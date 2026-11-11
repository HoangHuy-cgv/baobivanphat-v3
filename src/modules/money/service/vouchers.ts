import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { listEmployeeNames, readEmployee } from "../../access/public.ts";
import {
  listPartners,
  readCustomer,
  readPartner,
} from "../../catalog/public.ts";
import { allocateCode, recordChange, type Actor, type Env } from "../../platform/public.ts";
import {
  ACCOUNTS,
  MoneyError,
  assertAllocationsWithinAmount,
  computeUnallocatedAmount,
  initialVoucherState,
  parseAccount,
  parseAccountingUnit,
  parseVoucherAmount,
  parseVoucherState,
  type FinancialAccount,
  type OrderVoucherSummary,
  type UnallocatedReceiptSummary,
  type VoucherCategory,
  type VoucherKind,
  type VoucherLineInput,
  type VoucherState,
  type VoucherView,
} from "../model/voucher.ts";
import { cashVoucher, cashVoucherLine } from "../schema.ts";
import { forbidden, json, permissionLevel, readJson, sessionFor, unauthorized } from "./session.ts";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { cashVoucher, cashVoucherLine } });
}

export function moneyFail(error: MoneyError): Response {
  if (error.code === "voucher_not_found" || error.code === "order_not_found") {
    return json({ error: error.code }, 404);
  }
  if (error.code === "no_permission_refund") return json({ error: error.code }, 403);
  return json({ error: error.code }, 400);
}

type OrderSnapshot = {
  id: string;
  code: string;
  customerId: string;
  state: string;
};

async function readOrderSnapshot(env: Env, orderId: string): Promise<OrderSnapshot | null> {
  const row = await env.DB.prepare(
    "select id, code, customer_id as customerId, state from sales_order where id = ?",
  )
    .bind(orderId)
    .first<OrderSnapshot>();
  return row ?? null;
}

async function refundedForVoucher(env: Env, voucherId: string): Promise<number> {
  const row = await env.DB.prepare(
    "select coalesce(sum(cvl.allocated_amount), 0) as total " +
      "from cash_voucher_line cvl join cash_voucher cv on cv.id = cvl.cash_voucher_id " +
      "where cv.kind = 'pay' and cv.category = 'customer_refund' and cv.state = 'posted' " +
      "and cvl.reference_type = 'cash_voucher' and cvl.reference_id = ?",
  )
    .bind(voucherId)
    .first<{ total: number }>();
  return Number(row?.total ?? 0);
}

async function buildVoucherView(
  env: Env,
  row: typeof cashVoucher.$inferSelect,
): Promise<VoucherView> {
  const lines = await dbFor(env)
    .select()
    .from(cashVoucherLine)
    .where(eq(cashVoucherLine.cashVoucherId, row.id))
    .all();
  const allocatedAmount = lines.reduce((sum, entry) => sum + entry.allocatedAmount, 0);
  const refunded = row.kind === "receive" ? await refundedForVoucher(env, row.id) : 0;
  const unallocatedAmount =
    row.state === "cancel" ? 0 : computeUnallocatedAmount(row.amount, allocatedAmount, refunded);
  return {
    id: row.id,
    code: row.code,
    kind: row.kind === "receive" ? "receive" : "pay",
    category: row.category as VoucherView["category"],
    partnerId: row.partnerId,
    employeeId: row.employeeId,
    account: parseAccount(row.account),
    unit: parseAccountingUnit(row.unit),
    amount: row.amount,
    allocatedAmount,
    unallocatedAmount,
    state: parseVoucherState(row.state),
    note: row.note,
    createdBy: row.createdBy,
    postedBy: row.postedBy,
    postedAt: row.postedAt ? row.postedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    lines: lines.map((line) => ({
      id: line.id,
      referenceType: line.referenceType as VoucherLineInput["referenceType"],
      referenceId: line.referenceId,
      allocatedAmount: line.allocatedAmount,
    })),
  };
}

function ownCustomer(role: string, employeeId: string, salespersonId: string | null): boolean {
  if (role !== "sales") return true;
  return salespersonId !== null && salespersonId === employeeId;
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function parseOrderAllocations(raw: Record<string, unknown>, defaultAmount: number): VoucherLineInput[] {
  if (typeof raw.orderId === "string" && raw.orderId.trim() !== "") {
    return [
      {
        referenceType: "sales_order",
        referenceId: raw.orderId.trim(),
        allocatedAmount:
          raw.allocatedAmount !== undefined
            ? parseVoucherAmount(raw.allocatedAmount)
            : defaultAmount,
      },
    ];
  }
  if (!Array.isArray(raw.allocations)) return [];
  return raw.allocations.map((entry) => {
    if (entry === null || typeof entry !== "object") {
      throw new MoneyError("invalid_allocation", "an allocation line must be an object");
    }
    const item = entry as Record<string, unknown>;
    const referenceId = typeof item.referenceId === "string" ? item.referenceId.trim() : "";
    if (item.referenceType !== "sales_order" || referenceId === "") {
      throw new MoneyError("invalid_allocation", "Stage 3 vouchers only allocate to sales orders");
    }
    return {
      referenceType: "sales_order",
      referenceId,
      allocatedAmount: parseVoucherAmount(item.allocatedAmount),
    };
  });
}

async function assertOrderTargetsValid(
  env: Env,
  partnerId: string,
  allocations: readonly VoucherLineInput[],
): Promise<void> {
  for (const line of allocations) {
    if (line.referenceType !== "sales_order") continue;
    const target = await readOrderSnapshot(env, line.referenceId);
    if (!target) {
      throw new MoneyError("order_not_found", `${line.referenceId} names no sales order`);
    }
    if (target.state === "cancel") {
      throw new MoneyError("invalid_order_state", `${target.code} is cancelled`);
    }
    if (target.customerId !== partnerId) {
      throw new MoneyError(
        "invalid_allocation",
        `order ${target.code} does not belong to voucher partner ${partnerId}`,
      );
    }
  }
}

export async function createCashReceiptVoucher(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  const perm = permissionLevel(session, "record_money_in_voucher");
  if (perm === "deny") return forbidden();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_voucher_amount", "voucher payload must be an object");
    }
    const partnerId = typeof raw.partnerId === "string" ? raw.partnerId.trim() : "";
    if (partnerId === "") throw new MoneyError("invalid_customer", "voucher needs a partner");
    const customer = await readCustomer(env, partnerId);
    if (!customer || !customer.active) {
      throw new MoneyError("invalid_customer", `${partnerId} is no active customer`);
    }
    if (!ownCustomer(session.role, session.employeeId, customer.salespersonId)) {
      return forbidden();
    }
    const amount = parseVoucherAmount(raw.amount);
    const account = parseAccount(raw.account);
    const unit = parseAccountingUnit(raw.unit);
    if (session.role === "sales" && unit !== "van_phat") {
      return forbidden();
    }
    const note = textOrNull(raw.note);
    const allocations = parseOrderAllocations(raw, amount);
    if (session.role === "sales" && allocations.length === 0) {
      throw new MoneyError("invalid_allocation", "sales receipt draft must target a sales order");
    }
    assertAllocationsWithinAmount(amount, allocations);
    await assertOrderTargetsValid(env, customer.id, allocations);

    const state = initialVoucherState(session.role, "customer_receipt");
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "PT" },
      requestId: `cash-voucher:${id}`,
    });
    const now = new Date();
    const db = dbFor(env);
    await db.insert(cashVoucher).values({
      id,
      code: allocated.code,
      kind: "receive",
      category: "customer_receipt",
      partnerId: customer.id,
      employeeId: null,
      account,
      unit,
      amount,
      state,
      note,
      createdBy: session.employeeId,
      postedBy: state === "posted" ? session.employeeId : null,
      postedAt: state === "posted" ? now : null,
      settlementMonth: null,
      createdAt: now,
      updatedAt: now,
    });
    for (const line of allocations) {
      await db.insert(cashVoucherLine).values({
        id: crypto.randomUUID(),
        cashVoucherId: id,
        referenceType: line.referenceType,
        referenceId: line.referenceId,
        allocatedAmount: line.allocatedAmount,
        createdAt: now,
        updatedAt: now,
      });
    }
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: id,
      field: "state",
      before: null,
      after: state,
    });
    const stored = await db.select().from(cashVoucher).where(eq(cashVoucher.id, id)).get();
    if (!stored) throw new MoneyError("voucher_not_found", id);
    return json({ voucher: await buildVoucherView(env, stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function approveVoucher(
  env: Env,
  request: Request,
  voucherId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "submit_money_in_voucher") !== "allow") return forbidden();

  try {
    const db = dbFor(env);
    const current = await db.select().from(cashVoucher).where(eq(cashVoucher.id, voucherId)).get();
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    if (current.state !== "draft") {
      throw new MoneyError("invalid_voucher_state", "only draft vouchers can be posted");
    }
    if (current.category === "customer_refund" && permissionLevel(session, "approve_cash_refund") !== "allow") {
      throw new MoneyError("no_permission_refund", "only director approves customer refund");
    }
    if (current.settlementMonth !== null) {
      throw new MoneyError("settled_month_locked", "settlement voucher is locked");
    }
    if (current.partnerId !== null) {
      const lines = await db
        .select()
        .from(cashVoucherLine)
        .where(eq(cashVoucherLine.cashVoucherId, current.id))
        .all();
      await assertOrderTargetsValid(
        env,
        current.partnerId,
        lines.map((line) => ({
          referenceType: line.referenceType as VoucherLineInput["referenceType"],
          referenceId: line.referenceId,
          allocatedAmount: line.allocatedAmount,
        })),
      );
    }
    const now = new Date();
    await db
      .update(cashVoucher)
      .set({ state: "posted", postedBy: session.employeeId, postedAt: now, updatedAt: now })
      .where(eq(cashVoucher.id, current.id));
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: current.id,
      field: "state",
      before: "draft",
      after: "posted",
    });
    const updated = await db.select().from(cashVoucher).where(eq(cashVoucher.id, current.id)).get();
    if (!updated) throw new MoneyError("voucher_not_found", voucherId);
    return json({ voucher: await buildVoucherView(env, updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function cancelVoucher(
  env: Env,
  request: Request,
  voucherId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();

  try {
    const db = dbFor(env);
    const current = await db.select().from(cashVoucher).where(eq(cashVoucher.id, voucherId)).get();
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    if (current.state === "cancel") {
      throw new MoneyError("invalid_voucher_state", "voucher is already cancelled");
    }
    if (current.settlementMonth !== null) {
      throw new MoneyError("settled_month_locked", "settlement voucher cannot be cancelled");
    }

    const body = (await readJson(request)) as Record<string, unknown> | null;
    const reason = body !== null && typeof body === "object" ? textOrNull(body.reason) : null;

    if (current.state === "draft") {
      const perm = permissionLevel(session, "cancel_draft_voucher");
      if (perm === "deny") return forbidden();
      if (perm === "scoped") {
        if (current.createdBy !== session.employeeId || current.kind !== "receive") return forbidden();
        if (current.partnerId !== null) {
          const customer = await readCustomer(env, current.partnerId);
          if (!ownCustomer(session.role, session.employeeId, customer?.salespersonId ?? null)) {
            return forbidden();
          }
        }
      }
    } else {
      if (permissionLevel(session, "submit_money_in_voucher") !== "allow") return forbidden();
      if (reason === null) {
        throw new MoneyError("missing_reason", "cancelling a posted voucher requires a reason");
      }
    }

    const now = new Date();
    await db
      .update(cashVoucher)
      .set({ state: "cancel", updatedAt: now })
      .where(eq(cashVoucher.id, current.id));
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: current.id,
      field: "state",
      before: current.state,
      after: "cancel",
      ...(reason ? { reason } : {}),
    });
    const updated = await db.select().from(cashVoucher).where(eq(cashVoucher.id, current.id)).get();
    if (!updated) throw new MoneyError("voucher_not_found", voucherId);
    return json({ voucher: await buildVoucherView(env, updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function allocateVoucherToOrder(
  env: Env,
  request: Request,
  voucherId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "unlink_voucher_allocation") !== "allow") return forbidden();

  try {
    const db = dbFor(env);
    const current = await db.select().from(cashVoucher).where(eq(cashVoucher.id, voucherId)).get();
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    if (current.state !== "posted" || current.kind !== "receive" || current.partnerId === null) {
      throw new MoneyError("invalid_voucher_state", "only posted customer receipts can be allocated");
    }
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_allocation", "allocation payload required");
    }
    const orderId = typeof raw.orderId === "string" ? raw.orderId.trim() : "";
    if (orderId === "") throw new MoneyError("invalid_allocation", "target orderId required");
    const allocatedAmount = parseVoucherAmount(raw.allocatedAmount);

    const view = await buildVoucherView(env, current);
    if (allocatedAmount > view.unallocatedAmount) {
      throw new MoneyError(
        "allocation_exceeds_amount",
        `requested ${allocatedAmount} exceeds unallocated ${view.unallocatedAmount}`,
      );
    }
    await assertOrderTargetsValid(env, current.partnerId, [
      { referenceType: "sales_order", referenceId: orderId, allocatedAmount },
    ]);

    const now = new Date();
    const lineId = crypto.randomUUID();
    await db.insert(cashVoucherLine).values({
      id: lineId,
      cashVoucherId: current.id,
      referenceType: "sales_order",
      referenceId: orderId,
      allocatedAmount,
      createdAt: now,
      updatedAt: now,
    });
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: current.id,
      field: "allocation",
      before: null,
      after: `${orderId}:${allocatedAmount}`,
    });
    const fresh = await db.select().from(cashVoucher).where(eq(cashVoucher.id, current.id)).get();
    if (!fresh) throw new MoneyError("voucher_not_found", voucherId);
    return json({ voucher: await buildVoucherView(env, fresh) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function unlinkVoucherLine(
  env: Env,
  request: Request,
  lineId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "unlink_voucher_allocation") !== "allow") return forbidden();

  try {
    const db = dbFor(env);
    const line = await db.select().from(cashVoucherLine).where(eq(cashVoucherLine.id, lineId)).get();
    if (!line) throw new MoneyError("voucher_not_found", `${lineId} allocation line not found`);
    const voucher = await db
      .select()
      .from(cashVoucher)
      .where(eq(cashVoucher.id, line.cashVoucherId))
      .get();
    if (!voucher) throw new MoneyError("voucher_not_found", line.cashVoucherId);
    if (voucher.state === "cancel") {
      throw new MoneyError("invalid_voucher_state", "cannot unlink a cancelled voucher");
    }
    if (voucher.settlementMonth !== null) {
      throw new MoneyError("settled_month_locked", "cannot unlink a settlement voucher");
    }
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const reason = raw !== null && typeof raw === "object" ? textOrNull(raw.reason) : null;
    if (voucher.state === "posted" && reason === null) {
      throw new MoneyError("missing_reason", "unlinking a posted allocation requires a reason");
    }

    await db.delete(cashVoucherLine).where(eq(cashVoucherLine.id, line.id));
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: voucher.id,
      field: "allocation_unlink",
      before: `${line.referenceType}:${line.referenceId}:${line.allocatedAmount}`,
      after: null,
      ...(reason ? { reason } : {}),
    });
    const updated = await db.select().from(cashVoucher).where(eq(cashVoucher.id, voucher.id)).get();
    if (!updated) throw new MoneyError("voucher_not_found", voucher.id);
    return json({ voucher: await buildVoucherView(env, updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function listUnallocatedReceiptsRoute(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "unlink_voucher_allocation") !== "allow") return forbidden();
  const url = new URL(request.url);
  const partnerId = url.searchParams.get("partnerId")?.trim() ?? "";
  if (partnerId === "") return json({ vouchers: [] }, 200);
  return json({ vouchers: await listUnallocatedCustomerReceipts(env, partnerId) }, 200);
}

export async function readPaidAmountsForOrders(
  env: Env,
  orderIds: string[],
): Promise<Map<string, number>> {
  const paid = new Map<string, number>();
  if (orderIds.length === 0) return paid;
  const marks = orderIds.map(() => "?").join(",");
  const rows = await env.DB.prepare(
    `select cvl.reference_id as orderId, coalesce(sum(cvl.allocated_amount), 0) as total ` +
      `from cash_voucher_line cvl join cash_voucher cv on cv.id = cvl.cash_voucher_id ` +
      `where cv.kind = 'receive' and cv.state = 'posted' ` +
      `and cvl.reference_type = 'sales_order' and cvl.reference_id in (${marks}) ` +
      `group by cvl.reference_id`,
  )
    .bind(...orderIds)
    .all<{ orderId: string; total: number }>();
  for (const row of rows.results ?? []) {
    paid.set(row.orderId, Number(row.total ?? 0));
  }
  return paid;
}

export async function listOrderVouchers(
  env: Env,
  orderId: string,
): Promise<OrderVoucherSummary[]> {
  const rows = await env.DB.prepare(
    "select cv.id as id, cvl.id as lineId, cv.code as code, cv.state as state, cv.account as account, " +
      "cv.amount as amount, cvl.allocated_amount as allocatedAmount, cv.created_by as createdBy, " +
      "cv.note as note, cv.created_at as createdAt " +
      "from cash_voucher_line cvl join cash_voucher cv on cv.id = cvl.cash_voucher_id " +
      "where cvl.reference_type = 'sales_order' and cvl.reference_id = ? " +
      "and cv.state in ('draft', 'posted') " +
      "order by cv.created_at desc",
  )
    .bind(orderId)
    .all<{
      id: string;
      lineId: string;
      code: string;
      state: string;
      account: string;
      amount: number;
      allocatedAmount: number;
      createdBy: string;
      note: string | null;
      createdAt: number;
    }>();
  return (rows.results ?? []).map((row) => ({
    id: row.id,
    lineId: row.lineId,
    code: row.code,
    state: parseVoucherState(row.state),
    account: (ACCOUNTS as readonly string[]).includes(row.account)
      ? (row.account as FinancialAccount)
      : "cash",
    amount: Number(row.amount),
    allocatedAmount: Number(row.allocatedAmount),
    createdBy: row.createdBy,
    note: row.note,
    createdAt: new Date(Number(row.createdAt) * 1000).toISOString(),
  }));
}

export async function listUnallocatedCustomerReceipts(
  env: Env,
  partnerId: string,
): Promise<UnallocatedReceiptSummary[]> {
  const db = dbFor(env);
  const rows = await db
    .select()
    .from(cashVoucher)
    .where(eq(cashVoucher.partnerId, partnerId))
    .all();
  const candidates = rows.filter(
    (row) => row.kind === "receive" && row.category === "customer_receipt" && row.state === "posted",
  );
  if (candidates.length === 0) return [];
  const allLines = await db
    .select()
    .from(cashVoucherLine)
    .where(inArray(cashVoucherLine.cashVoucherId, candidates.map((row) => row.id)))
    .all();
  const out: UnallocatedReceiptSummary[] = [];
  for (const row of candidates) {
    const allocated = allLines
      .filter((line) => line.cashVoucherId === row.id)
      .reduce((sum, line) => sum + line.allocatedAmount, 0);
    const refunded = await refundedForVoucher(env, row.id);
    const unallocated = computeUnallocatedAmount(row.amount, allocated, refunded);
    if (unallocated <= 0) continue;
    out.push({
      id: row.id,
      code: row.code,
      account: parseAccount(row.account),
      amount: row.amount,
      unallocatedAmount: unallocated,
      note: row.note,
      createdAt: row.createdAt.toISOString(),
    });
  }
  return out;
}

export async function unlinkDraftOrderAllocations(
  env: Env,
  actor: Actor,
  orderId: string,
  reason: string,
): Promise<void> {
  const db = dbFor(env);
  const rows = await env.DB.prepare(
    "select cvl.id as lineId, cv.id as voucherId, cv.state as state, cvl.allocated_amount as allocatedAmount " +
      "from cash_voucher_line cvl join cash_voucher cv on cv.id = cvl.cash_voucher_id " +
      "where cvl.reference_type = 'sales_order' and cvl.reference_id = ? and cv.state = 'draft'",
  )
    .bind(orderId)
    .all<{ lineId: string; voucherId: string; state: VoucherState; allocatedAmount: number }>();
  for (const row of rows.results ?? []) {
    await db.delete(cashVoucherLine).where(eq(cashVoucherLine.id, row.lineId));
    await recordChange(env, actor, {
      entity: "cash_voucher",
      entityId: row.voucherId,
      field: "allocation_unlink",
      before: `sales_order:${orderId}:${row.allocatedAmount}`,
      after: null,
      reason,
    });
  }
}

export type VoucherRow = {
  id: string;
  code: string;
  kind: VoucherKind;
  category: VoucherCategory;
  partnerId: string | null;
  partnerName: string | null;
  employeeId: string | null;
  employeeName: string | null;
  account: FinancialAccount;
  unit: "van_phat" | "blowing_machine";
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  state: VoucherState;
  note: string | null;
  createdAt: string;
  createdBy: string;
};

export const PAY_CATEGORIES: readonly VoucherCategory[] = [
  "supplier_payment",
  "salary",
  "operations",
  "logistics",
  "other",
];

export function parseCategoryOf(
  raw: unknown,
  allowed: readonly VoucherCategory[],
): VoucherCategory {
  for (const category of allowed) {
    if (raw === category) return category;
  }
  throw new MoneyError("invalid_category", `${String(raw)} is not a category this voucher can carry`);
}

/** Every voucher the finance screen lists, both directions, newest first. */
export async function listCashVouchers(env: Env): Promise<VoucherRow[]> {
  const db = dbFor(env);
  const rows = await db.select().from(cashVoucher).all();
  if (rows.length === 0) return [];
  const lines = await db.select().from(cashVoucherLine).all();
  const refunded = await env.DB.prepare(
    "select cvl.reference_id as voucherId, coalesce(sum(cvl.allocated_amount), 0) as total " +
      "from cash_voucher_line cvl join cash_voucher cv on cv.id = cvl.cash_voucher_id " +
      "where cv.kind = 'pay' and cv.category = 'customer_refund' and cv.state = 'posted' " +
      "and cvl.reference_type = 'cash_voucher' group by cvl.reference_id",
  ).all<{ voucherId: string; total: number }>();
  const refundedBy = new Map(
    (refunded.results ?? []).map((row) => [row.voucherId, Number(row.total ?? 0)]),
  );
  const partners = new Map((await listPartners(env)).map((partner) => [partner.id, partner.name]));
  const people = new Map((await listEmployeeNames(env)).map((person) => [person.id, person.name]));

  return [...rows]
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
    .map((row) => {
      const allocatedAmount = lines
        .filter((line) => line.cashVoucherId === row.id)
        .reduce((sum, line) => sum + line.allocatedAmount, 0);
      const unallocatedAmount =
        row.state === "cancel"
          ? 0
          : computeUnallocatedAmount(
              row.amount,
              allocatedAmount,
              row.kind === "receive" ? (refundedBy.get(row.id) ?? 0) : 0,
            );
      return {
        id: row.id,
        code: row.code,
        kind: row.kind === "receive" ? ("receive" as const) : ("pay" as const),
        category: row.category as VoucherCategory,
        partnerId: row.partnerId,
        partnerName: row.partnerId === null ? null : (partners.get(row.partnerId) ?? null),
        employeeId: row.employeeId,
        employeeName: row.employeeId === null ? null : (people.get(row.employeeId) ?? null),
        account: parseAccount(row.account),
        unit: parseAccountingUnit(row.unit) as "van_phat" | "blowing_machine",
        amount: row.amount,
        allocatedAmount,
        unallocatedAmount,
        state: parseVoucherState(row.state),
        note: row.note,
        createdAt: row.createdAt.toISOString(),
        createdBy: row.createdBy,
      };
    });
}

export async function createCashPaymentVoucher(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") === "deny") return forbidden();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_category", "a payment voucher names its category");
    }
    const category = parseCategoryOf(raw.category, PAY_CATEGORIES);
    const amount = parseVoucherAmount(raw.amount);
    const account = parseAccount(raw.account);
    const unit = parseAccountingUnit(raw.unit);
    const note = textOrNull(raw.note);
    const partnerId = typeof raw.partnerId === "string" ? raw.partnerId.trim() : "";
    const employeeId = typeof raw.employeeId === "string" ? raw.employeeId.trim() : "";

    let partner: string | null = null;
    let employee: string | null = null;

    if (category === "salary") {
      if (employeeId === "") {
        throw new MoneyError("invalid_employee", "a salary voucher names the employee");
      }
      if (partnerId !== "") {
        throw new MoneyError("invalid_partner", "a salary voucher carries no partner");
      }
      const person = await readEmployee(env, employeeId);
      if (!person) throw new MoneyError("invalid_employee", `${employeeId} is not an employee`);
      employee = person.id;
    } else if (category === "supplier_payment") {
      if (partnerId === "") {
        throw new MoneyError("invalid_partner", "a supplier payment names the supplier");
      }
      const found = await readPartner(env, partnerId);
      if (!found || !found.isSupplier) {
        throw new MoneyError("invalid_partner", `${partnerId} is not a supplier`);
      }
      partner = found.id;
    } else if (partnerId !== "") {
      const found = await readPartner(env, partnerId);
      if (!found) throw new MoneyError("invalid_partner", `${partnerId} names no partner`);
      partner = found.id;
    }

    const state = initialVoucherState(session.role, category);
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "PC" },
      requestId: `cash-voucher:${id}`,
    });
    const now = new Date();
    const db = dbFor(env);
    await db.insert(cashVoucher).values({
      id,
      code: allocated.code,
      kind: "pay",
      category,
      partnerId: partner,
      employeeId: employee,
      account,
      unit,
      amount,
      state,
      note,
      createdBy: session.employeeId,
      postedBy: state === "posted" ? session.employeeId : null,
      postedAt: state === "posted" ? now : null,
      settlementMonth: null,
      createdAt: now,
      updatedAt: now,
    });
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: id,
      field: "state",
      before: null,
      after: state,
    });
    const stored = await db.select().from(cashVoucher).where(eq(cashVoucher.id, id)).get();
    if (!stored) throw new MoneyError("voucher_not_found", id);
    return json({ voucher: await buildVoucherView(env, stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}
