import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import {
  can,
  canOpenScreen,
  listSalespeople,
  readEmployee,
  type ActionCode,
  type Role,
} from "../../access/public.ts";
import {
  allocateCode,
  listChanges,
  readSession,
  recordChange,
  type Actor,
  type ChangeRecord,
  type Env,
} from "../../platform/public.ts";
import {
  CustomerError,
  assertPaymentModeMove,
  customerChanges,
  parseCustomerInput,
  statusChange,
  type CustomerInput,
  type CustomerRow,
} from "../model/customer.ts";
import { customer } from "../schema.ts";

const ENTITY = "customer";
const CREATE_ACTION: ActionCode = "create_or_edit_customer_master";
const DEACTIVATE_ACTION: ActionCode = "deactivate_customer_master";

type Session = { actor: Actor; role: Role };

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { customer } });
}

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

function forbidden(): Response {
  return json({ error: "no_permission" }, 403);
}

function failed(error: CustomerError): Response {
  const status = error.code === "payment_mode_one_way" ? 409 : 400;
  return json({ error: error.code }, status);
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function sessionFor(env: Env, request: Request): Promise<Session | null> {
  const actor = await readSession(env, request);
  if (!actor) return null;
  const employee = await readEmployee(env, actor.userId);
  if (!employee) return null;
  return { actor, role: employee.role };
}

function allowed(session: Session, action: ActionCode): boolean {
  return canOpenScreen(session.role, "catalog") && can(session.role, action) === "allow";
}

function toRow(row: typeof customer.$inferSelect): CustomerRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    paymentMode: row.paymentMode,
    salespersonId: row.salespersonId,
    status: row.status,
  };
}

async function assertSalesperson(env: Env, salespersonId: string | null): Promise<void> {
  if (salespersonId === null) return;
  const people = await listSalespeople(env);
  if (!people.some((person) => person.id === salespersonId)) {
    throw new CustomerError("invalid_salesperson", `${salespersonId} is not an active salesperson`);
  }
}

async function inputFrom(env: Env, request: Request): Promise<CustomerInput> {
  const input = parseCustomerInput(await readJson(request));
  await assertSalesperson(env, input.salespersonId);
  return input;
}

function recordFields(
  env: Env,
  actor: Actor,
  customerId: string,
  changes: ReturnType<typeof customerChanges>,
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity: ENTITY,
        entityId: customerId,
        field: change.field,
        before: change.before,
        after: change.after,
      }),
    ),
  );
}

export async function listCustomerMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!canOpenScreen(session.role, "catalog")) return forbidden();
  const rows = await dbFor(env)
    .select()
    .from(customer)
    .where(eq(customer.status, "active"))
    .orderBy(asc(customer.code));
  return json({ customers: rows.map(toRow), salespeople: await listSalespeople(env) }, 200);
}

export async function createCustomerMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, CREATE_ACTION)) return forbidden();
  try {
    const input = await inputFrom(env, request);
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "KH" },
      requestId: `customer:${id}`,
    });
    const now = new Date();
    await dbFor(env)
      .insert(customer)
      .values({
        id,
        code: allocated.code,
        name: input.name,
        paymentMode: input.paymentMode,
        salespersonId: input.salespersonId,
        status: "active",
        createdAt: now,
        updatedAt: now,
      });
    const row = await dbFor(env).select().from(customer).where(eq(customer.id, id)).get();
    return json({ customer: row ? toRow(row) : null }, 201);
  } catch (error) {
    if (error instanceof CustomerError) return failed(error);
    throw error;
  }
}

export async function updateCustomerMaster(
  env: Env,
  request: Request,
  customerId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, CREATE_ACTION)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(customer).where(eq(customer.id, customerId)).get();
  if (!current || current.status !== "active") return json({ error: "customer_not_found" }, 404);
  try {
    const input = await inputFrom(env, request);
    assertPaymentModeMove(current.paymentMode, input.paymentMode);
    const changes = customerChanges(
      {
        name: current.name,
        paymentMode: current.paymentMode,
        salespersonId: current.salespersonId,
      },
      input,
    );
    if (changes.length === 0) return json({ customer: toRow(current), changed: 0 }, 200);
    await db
      .update(customer)
      .set({
        name: input.name,
        paymentMode: input.paymentMode,
        salespersonId: input.salespersonId,
        updatedAt: new Date(),
      })
      .where(eq(customer.id, customerId));
    await recordFields(env, session.actor, customerId, changes);
    const updated = await db.select().from(customer).where(eq(customer.id, customerId)).get();
    return json({ customer: updated ? toRow(updated) : null, changed: changes.length }, 200);
  } catch (error) {
    if (error instanceof CustomerError) return failed(error);
    throw error;
  }
}

export async function deactivateCustomerMaster(
  env: Env,
  request: Request,
  customerId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, DEACTIVATE_ACTION)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(customer).where(eq(customer.id, customerId)).get();
  if (!current) return json({ error: "customer_not_found" }, 404);
  const change = statusChange(current.status, "inactive");
  if (change === null) return json({ customer: toRow(current), changed: 0 }, 200);
  await db
    .update(customer)
    .set({ status: "inactive", updatedAt: new Date() })
    .where(eq(customer.id, customerId));
  await recordFields(env, session.actor, customerId, [change]);
  const updated = await db.select().from(customer).where(eq(customer.id, customerId)).get();
  return json({ customer: updated ? toRow(updated) : null, changed: 1 }, 200);
}

export async function customerHistory(
  env: Env,
  request: Request,
  customerId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!canOpenScreen(session.role, "catalog")) return forbidden();
  const history: ChangeRecord[] = await listChanges(env, ENTITY, customerId);
  return json({ history }, 200);
}
