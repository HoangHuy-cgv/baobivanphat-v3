import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { listSalespeople, type ActionCode } from "../../access/public.ts";
import {
  allocateCode,
  listChanges,
  recordChange,
  type Actor,
  type ChangeRecord,
  type Env,
} from "../../platform/public.ts";
import { isNameKeyConflict, nameKey } from "../model/name.ts";
import {
  PartnerError,
  assertCustomerPaymentModeMove,
  holdsAnyRoleAction,
  holdsEveryRoleAction,
  parsePartnerInput,
  partnerChanges,
  refusedChanges,
  rolesOf,
  statusChange,
  type PartnerRow,
  type PartnerSnapshot,
  type RoleActions,
} from "../model/partner.ts";
import { partner } from "../schema.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const ENTITY = "partner";
const CUSTOMER_ACTION: ActionCode = "create_or_edit_partner_customer_role";
const SUPPLIER_ACTION: ActionCode = "create_or_edit_partner_supplier_role_or_material";
const DEACTIVATE_ACTION: ActionCode = "deactivate_partner";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { partner } });
}

function failed(error: PartnerError): Response {
  const status = error.code === "payment_mode_one_way" ? 409 : 400;
  return json({ error: error.code }, status);
}

function toRow(row: typeof partner.$inferSelect): PartnerRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    fullName: row.fullName,
    taxCode: row.taxCode,
    status: row.status,
    customer:
      row.isCustomer && row.customerPaymentMode !== null
        ? { paymentMode: row.customerPaymentMode, salespersonId: row.salespersonId }
        : null,
    supplier:
      row.isSupplier && row.supplierKind !== null && row.supplierPaymentMode !== null
        ? { kind: row.supplierKind, paymentMode: row.supplierPaymentMode }
        : null,
  };
}

function snapshotOf(row: typeof partner.$inferSelect): PartnerSnapshot {
  const mapped = toRow(row);
  return {
    name: mapped.name,
    fullName: mapped.fullName,
    taxCode: mapped.taxCode,
    customer: mapped.customer,
    supplier: mapped.supplier,
  };
}

function actionsFor(
  session: NonNullable<Awaited<ReturnType<typeof sessionFor>>>,
): RoleActions {
  return {
    customer: allowed(session, CUSTOMER_ACTION),
    supplier: allowed(session, SUPPLIER_ACTION),
  };
}

async function assertSalesperson(env: Env, salespersonId: string | null): Promise<void> {
  if (salespersonId === null) return;
  const people = await listSalespeople(env);
  if (!people.some((person) => person.id === salespersonId)) {
    throw new PartnerError("invalid_salesperson", `${salespersonId} is not an active salesperson`);
  }
}

function recordFields(
  env: Env,
  actor: Actor,
  partnerId: string,
  changes: ReturnType<typeof partnerChanges>,
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity: ENTITY,
        entityId: partnerId,
        field: change.field,
        before: change.before,
        after: change.after,
      }),
    ),
  );
}

export async function listPartnerMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const rows = await dbFor(env)
    .select()
    .from(partner)
    .where(eq(partner.status, "active"))
    .orderBy(asc(partner.code));
  return json({ partners: rows.map(toRow), salespeople: await listSalespeople(env) }, 200);
}

export async function createPartnerMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  try {
    const input = parsePartnerInput(await readJson(request));
    const wanted = rolesOf(input);
    if (!holdsEveryRoleAction(wanted, actionsFor(session))) return forbidden();
    if (
      input.customer?.paymentMode === "postpaid" &&
      !allowed(session, "set_customer_to_postpaid")
    ) {
      return forbidden();
    }
    await assertSalesperson(env, input.customer?.salespersonId ?? null);
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "DT" },
      requestId: `partner:${id}`,
    });
    const now = new Date();
    const db = dbFor(env);
    await db.insert(partner).values({
      id,
      code: allocated.code,
      name: input.name,
      nameKey: nameKey(input.name),
      fullName: input.fullName,
      taxCode: input.taxCode,
      isCustomer: input.customer !== null,
      customerPaymentMode: input.customer?.paymentMode ?? null,
      salespersonId: input.customer?.salespersonId ?? null,
      isSupplier: input.supplier !== null,
      supplierKind: input.supplier?.kind ?? null,
      supplierPaymentMode: input.supplier?.paymentMode ?? null,
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    const row = await db.select().from(partner).where(eq(partner.id, id)).get();
    return json({ partner: row ? toRow(row) : null }, 201);
  } catch (error) {
    if (error instanceof PartnerError) return failed(error);
    if (isNameKeyConflict(error)) return json({ error: "duplicate_name" }, 409);
    throw error;
  }
}

export async function updatePartnerMaster(
  env: Env,
  request: Request,
  partnerId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(partner).where(eq(partner.id, partnerId)).get();
  if (!current || current.status !== "active") return json({ error: "partner_not_found" }, 404);
  try {
    const input = parsePartnerInput(await readJson(request));
    await assertSalesperson(env, input.customer?.salespersonId ?? null);
    const before = snapshotOf(current);
    const changes = partnerChanges(before, input);
    if (changes.length === 0) return json({ partner: toRow(current), changed: 0 }, 200);
    const actions = actionsFor(session);
    const heldRoles = [...new Set([...rolesOf(before), ...rolesOf(input)])];
    if (!holdsAnyRoleAction(heldRoles, actions)) return forbidden();
    if (refusedChanges(changes, actions).length > 0) return forbidden();
    if (
      before.customer?.paymentMode !== "postpaid" &&
      input.customer?.paymentMode === "postpaid" &&
      !allowed(session, "set_customer_to_postpaid")
    ) {
      return forbidden();
    }
    assertCustomerPaymentModeMove(
      before.customer?.paymentMode ?? null,
      input.customer?.paymentMode ?? null,
    );
    await db
      .update(partner)
      .set({
        name: input.name,
        nameKey: nameKey(input.name),
        fullName: input.fullName,
        taxCode: input.taxCode,
        isCustomer: input.customer !== null,
        customerPaymentMode: input.customer?.paymentMode ?? null,
        salespersonId: input.customer?.salespersonId ?? null,
        isSupplier: input.supplier !== null,
        supplierKind: input.supplier?.kind ?? null,
        supplierPaymentMode: input.supplier?.paymentMode ?? null,
        updatedAt: new Date(),
      })
      .where(eq(partner.id, partnerId));
    await recordFields(env, session.actor, partnerId, changes);
    const updated = await db.select().from(partner).where(eq(partner.id, partnerId)).get();
    return json({ partner: updated ? toRow(updated) : null, changed: changes.length }, 200);
  } catch (error) {
    if (error instanceof PartnerError) return failed(error);
    throw error;
  }
}

export async function deactivatePartnerMaster(
  env: Env,
  request: Request,
  partnerId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, DEACTIVATE_ACTION)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(partner).where(eq(partner.id, partnerId)).get();
  if (!current) return json({ error: "partner_not_found" }, 404);
  const change = statusChange(current.status, "inactive");
  if (change === null) return json({ partner: toRow(current), changed: 0 }, 200);
  await db
    .update(partner)
    .set({ status: "inactive", updatedAt: new Date() })
    .where(eq(partner.id, partnerId));
  await recordFields(env, session.actor, partnerId, [change]);
  const updated = await db.select().from(partner).where(eq(partner.id, partnerId)).get();
  return json({ partner: updated ? toRow(updated) : null, changed: 1 }, 200);
}

export async function partnerHistory(
  env: Env,
  request: Request,
  partnerId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const history: ChangeRecord[] = await listChanges(env, ENTITY, partnerId);
  return json({ history }, 200);
}
