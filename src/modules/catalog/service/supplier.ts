import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { ActionCode } from "../../access/public.ts";
import {
  allocateCode,
  listChanges,
  recordChange,
  type Actor,
  type ChangeRecord,
  type Env,
} from "../../platform/public.ts";
import {
  SupplierError,
  parseSupplierInput,
  supplierChanges,
  type SupplierRow,
} from "../model/supplier.ts";
import { supplier } from "../schema.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const ENTITY = "supplier";
const CREATE_ACTION: ActionCode = "create_or_edit_supplier_or_material";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { supplier } });
}

function toRow(row: typeof supplier.$inferSelect): SupplierRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    kind: row.kind,
    paymentMode: row.paymentMode,
  };
}

function recordFields(
  env: Env,
  actor: Actor,
  supplierId: string,
  changes: ReturnType<typeof supplierChanges>,
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity: ENTITY,
        entityId: supplierId,
        field: change.field,
        before: change.before,
        after: change.after,
      }),
    ),
  );
}

export async function listSupplierMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const rows = await dbFor(env).select().from(supplier).orderBy(asc(supplier.code));
  return json({ suppliers: rows.map(toRow) }, 200);
}

export async function createSupplierMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, CREATE_ACTION)) return forbidden();
  try {
    const input = parseSupplierInput(await readJson(request));
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "NCC" },
      requestId: `supplier:${id}`,
    });
    const now = new Date();
    await dbFor(env).insert(supplier).values({
      id,
      code: allocated.code,
      name: input.name,
      kind: input.kind,
      paymentMode: input.paymentMode,
      createdAt: now,
      updatedAt: now,
    });
    const row = await dbFor(env).select().from(supplier).where(eq(supplier.id, id)).get();
    return json({ supplier: row ? toRow(row) : null }, 201);
  } catch (error) {
    if (error instanceof SupplierError) return json({ error: error.code }, 400);
    throw error;
  }
}

export async function updateSupplierMaster(
  env: Env,
  request: Request,
  supplierId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, CREATE_ACTION)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(supplier).where(eq(supplier.id, supplierId)).get();
  if (!current) return json({ error: "supplier_not_found" }, 404);
  try {
    const input = parseSupplierInput(await readJson(request));
    const changes = supplierChanges(
      { name: current.name, kind: current.kind, paymentMode: current.paymentMode },
      input,
    );
    if (changes.length === 0) return json({ supplier: toRow(current), changed: 0 }, 200);
    await db
      .update(supplier)
      .set({
        name: input.name,
        kind: input.kind,
        paymentMode: input.paymentMode,
        updatedAt: new Date(),
      })
      .where(eq(supplier.id, supplierId));
    await recordFields(env, session.actor, supplierId, changes);
    const updated = await db.select().from(supplier).where(eq(supplier.id, supplierId)).get();
    return json({ supplier: updated ? toRow(updated) : null, changed: changes.length }, 200);
  } catch (error) {
    if (error instanceof SupplierError) return json({ error: error.code }, 400);
    throw error;
  }
}

export async function supplierHistory(
  env: Env,
  request: Request,
  supplierId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const history: ChangeRecord[] = await listChanges(env, ENTITY, supplierId);
  return json({ history }, 200);
}
