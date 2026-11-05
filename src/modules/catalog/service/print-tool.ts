import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import {
  allocateCode,
  listChanges,
  recordChange,
  type Actor,
  type ChangeRecord,
  type Env,
} from "../../platform/public.ts";
import {
  parsePrintToolInput,
  printToolChanges,
  refusePrintToolStockDocument,
  PrintToolError,
  type FieldChange,
  type PrintToolInput,
  type PrintToolRow,
} from "../model/print-tool.ts";
import { partner, printTool } from "../schema.ts";
import { forbidden, json, mayOpen, readJson, sessionFor, unauthorized } from "./session.ts";

const ENTITY = "print_tool";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { partner, printTool } });
}

function toRow(row: typeof printTool.$inferSelect): PrintToolRow {
  return {
    id: row.id,
    code: row.code,
    partnerId: row.partnerId,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
    location: row.location,
    paid: row.paid,
  };
}

function inputOf(row: typeof printTool.$inferSelect): PrintToolInput {
  return {
    partnerId: row.partnerId,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
    location: row.location,
  };
}

function failed(error: PrintToolError): Response {
  return json({ error: error.code }, 400);
}

async function customerHoldsRole(env: Env, partnerId: string): Promise<boolean> {
  const row = await dbFor(env)
    .select({ isCustomer: partner.isCustomer })
    .from(partner)
    .where(eq(partner.id, partnerId))
    .get();
  return row?.isCustomer === true;
}

function recordFields(
  env: Env,
  actor: Actor,
  printToolId: string,
  changes: FieldChange[],
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity: ENTITY,
        entityId: printToolId,
        field: change.field,
        before: change.before,
        after: change.after,
      }),
    ),
  );
}

export async function listPrintToolMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const rows = await dbFor(env).select().from(printTool).orderBy(asc(printTool.code));
  return json({ printTools: rows.map(toRow) }, 200);
}

export async function createPrintToolMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  try {
    const input = parsePrintToolInput(await readJson(request));
    if (!(await customerHoldsRole(env, input.partnerId))) {
      throw new PrintToolError("invalid_print_tool_customer", "a print tool needs a customer");
    }
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "CTI" },
      requestId: `print_tool:${id}`,
    });
    const now = new Date();
    await dbFor(env).insert(printTool).values({
      id,
      code: allocated.code,
      partnerId: input.partnerId,
      quantity: input.quantity,
      unitPrice: input.unitPrice,
      location: input.location,
      paid: false,
      createdAt: now,
      updatedAt: now,
    });
    const row = await dbFor(env).select().from(printTool).where(eq(printTool.id, id)).get();
    return json({ printTool: row ? toRow(row) : null }, 201);
  } catch (error) {
    if (error instanceof PrintToolError) return failed(error);
    throw error;
  }
}

export async function updatePrintToolMaster(
  env: Env,
  request: Request,
  printToolId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(printTool).where(eq(printTool.id, printToolId)).get();
  if (!current) return json({ error: "print_tool_not_found" }, 404);
  try {
    const raw = await readJson(request);
    const input = parsePrintToolInput(
      raw !== null && typeof raw === "object" && !Array.isArray(raw)
        ? { ...inputOf(current), ...raw }
        : raw,
    );
    if (input.partnerId !== current.partnerId && !(await customerHoldsRole(env, input.partnerId))) {
      throw new PrintToolError("invalid_print_tool_customer", "a print tool needs a customer");
    }
    const changes = printToolChanges(inputOf(current), input);
    if (changes.length === 0) return json({ printTool: toRow(current), changed: 0 }, 200);
    await db
      .update(printTool)
      .set({
        partnerId: input.partnerId,
        quantity: input.quantity,
        unitPrice: input.unitPrice,
        location: input.location,
        updatedAt: new Date(),
      })
      .where(eq(printTool.id, printToolId));
    await recordFields(env, session.actor, printToolId, changes);
    const updated = await db.select().from(printTool).where(eq(printTool.id, printToolId)).get();
    return json({ printTool: updated ? toRow(updated) : null, changed: changes.length }, 200);
  } catch (error) {
    if (error instanceof PrintToolError) return failed(error);
    throw error;
  }
}

export async function printToolHistory(
  env: Env,
  request: Request,
  printToolId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const history: ChangeRecord[] = await listChanges(env, ENTITY, printToolId);
  return json({ history }, 200);
}

export async function postPrintToolStock(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  try {
    refusePrintToolStockDocument(await readJson(request));
  } catch (error) {
    if (error instanceof PrintToolError) return failed(error);
    throw error;
  }
}
