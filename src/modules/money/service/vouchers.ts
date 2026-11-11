import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { listEmployeeNames, readEmployee } from "../../access/public.ts";
import {
  listPartners,
  partnerLegalName,
  readCustomer,
  readPartner,
} from "../../catalog/public.ts";
import { allocateCode, listChanges, recordChange, type Actor, type Env } from "../../platform/public.ts";
import {
  TIME_SPAN_IDS,
  filterLedger,
  type LedgerFilter,
  type TimeSpan,
} from "../model/board.ts";
import { paginate, parsePageQuery, type PageQuery } from "../model/page.ts";
import {
  ACCOUNTS,
  MoneyError,
  VOUCHER_STATES,
  categorySpec,
  assertAllocationsWithinAmount,
  computeUnallocatedAmount,
  initialVoucherState,
  parseAccount,
  parseAccountingUnit,
  parseCategoryOf,
  parseVoucherAmount,
  parseVoucherState,
  type FinancialAccount,
  type OrderVoucherSummary,
  type UnallocatedReceiptSummary,
  type VoucherCategory,
  type VoucherHistoryEntry,
  type VoucherKind,
  type VoucherLineInput,
  type VoucherState,
  type VoucherView,
} from "../model/voucher.ts";
import { cashVoucher, cashVoucherLine } from "../schema.ts";
import { assertBlowingMonthOpen } from "./blowing-close.ts";
import { refundCreditFor } from "./refund-credit.ts";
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

async function readReferenceCode(
  env: Env,
  referenceType: VoucherLineInput["referenceType"],
  referenceId: string,
): Promise<string | null> {
  if (referenceType === "sales_order") {
    const row = await env.DB.prepare("select code from sales_order where id = ?")
      .bind(referenceId)
      .first<{ code: string }>();
    return row?.code ?? null;
  }
  if (referenceType === "cash_voucher") {
    const row = await env.DB.prepare("select code from cash_voucher where id = ?")
      .bind(referenceId)
      .first<{ code: string }>();
    return row?.code ?? null;
  }
  return null;
}

export async function buildVoucherView(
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
  const [partner, employee, creator, poster] = await Promise.all([
    row.partnerId === null ? null : readPartner(env, row.partnerId),
    row.employeeId === null ? null : readEmployee(env, row.employeeId),
    readEmployee(env, row.createdBy),
    row.postedBy === null ? null : readEmployee(env, row.postedBy),
  ]);
  const lineViews = await Promise.all(
    lines.map(async (line) => {
      const referenceType = line.referenceType as VoucherLineInput["referenceType"];
      return {
        id: line.id,
        referenceType,
        referenceId: line.referenceId,
        referenceCode: await readReferenceCode(env, referenceType, line.referenceId),
        allocatedAmount: line.allocatedAmount,
      };
    }),
  );
  const history: VoucherHistoryEntry[] = (
    await listChanges(env, "cash_voucher", row.id, 50)
  ).map((entry) => ({
    actorId: entry.actorId,
    actorName: entry.actorName,
    field: entry.field,
    before: entry.before,
    after: entry.after,
    reason: entry.reason ?? null,
    at: entry.at,
  }));
  return {
    id: row.id,
    code: row.code,
    kind: row.kind === "receive" ? "receive" : "pay",
    category: row.category as VoucherView["category"],
    partnerId: row.partnerId,
    partnerCode: partner?.code ?? null,
    partnerName: partner?.name ?? null,
    partnerLegalName: partner === null ? null : partnerLegalName(partner),
    employeeId: row.employeeId,
    employeeName: employee?.name ?? null,
    account: parseAccount(row.account),
    unit: parseAccountingUnit(row.unit),
    amount: row.amount,
    allocatedAmount,
    unallocatedAmount,
    state: parseVoucherState(row.state),
    note: row.note,
    createdBy: row.createdBy,
    createdByName: creator?.name ?? null,
    postedBy: row.postedBy,
    postedByName: poster?.name ?? null,
    postedAt: row.postedAt ? row.postedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    lines: lineViews,
    history,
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

export async function createCashReceiptVoucher(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_voucher_amount", "voucher payload must be an object");
    }
    const category = parseCategoryOf("receive", raw.category ?? "customer_receipt", true);
    const spec = categorySpec("receive", category);
    const action = category === "scrap_sale" ? "record_scrap_sale" : "record_money_in_voucher";
    const perm = permissionLevel(session, action);
    if (perm === "deny") return forbidden();
    if (category !== "customer_receipt" && perm !== "allow") return forbidden();

    let partnerId: string | null = null;
    if (spec.party === "customer") {
      const rawPartner = typeof raw.partnerId === "string" ? raw.partnerId.trim() : "";
      if (rawPartner === "") throw new MoneyError("invalid_customer", "voucher needs a partner");
      const customer = await readCustomer(env, rawPartner);
      if (!customer || !customer.active) {
        throw new MoneyError("invalid_customer", `${rawPartner} is no active customer`);
      }
      if (!ownCustomer(session.role, session.employeeId, customer.salespersonId)) {
        return forbidden();
      }
      partnerId = customer.id;
    } else if (spec.party === "optional") {
      const rawPartner = typeof raw.partnerId === "string" ? raw.partnerId.trim() : "";
      if (rawPartner !== "") {
        const partner = await readPartner(env, rawPartner);
        if (!partner) throw new MoneyError("invalid_partner", `${rawPartner} names no partner`);
        partnerId = partner.id;
      }
    } else if (typeof raw.partnerId === "string" && raw.partnerId.trim() !== "") {
      throw new MoneyError("invalid_partner", "this category carries no partner");
    }

    const amount = parseVoucherAmount(raw.amount);
    const account = parseAccount(raw.account);
    const unit = parseAccountingUnit(raw.unit);
    if (session.role === "sales" && unit !== "van_phat") {
      return forbidden();
    }
    await assertBlowingMonthOpen(env, unit, now);
    const note = textOrNull(raw.note);

    let allocations: VoucherLineInput[] = [];
    if (spec.allocation === "sales_order") {
      allocations = parseOrderAllocations(raw, amount);
      if (session.role === "sales" && allocations.length === 0) {
        throw new MoneyError("invalid_allocation", "sales receipt draft must target a sales order");
      }
      assertAllocationsWithinAmount(amount, allocations);
      if (partnerId === null) throw new MoneyError("invalid_customer", "voucher needs a partner");
      await assertOrderTargetsValid(env, partnerId, allocations);
    } else if (
      (typeof raw.orderId === "string" && raw.orderId.trim() !== "") ||
      (Array.isArray(raw.allocations) && raw.allocations.length > 0)
    ) {
      throw new MoneyError("invalid_allocation", `${category} carries no allocation`);
    }

    const state = initialVoucherState(session.role, category);
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "PT" },
      requestId: `cash-voucher:${id}`,
    });
    const db = dbFor(env);
    await db.insert(cashVoucher).values({
      id,
      code: allocated.code,
      kind: "receive",
      category,
      partnerId,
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

export async function getVoucher(
  env: Env,
  request: Request,
  voucherId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") !== "allow") return forbidden();
  try {
    const row = await dbFor(env).select().from(cashVoucher).where(eq(cashVoucher.id, voucherId)).get();
    if (!row) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    return json({ voucher: await buildVoucherView(env, row) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function updateDraftVoucher(
  env: Env,
  request: Request,
  voucherId: string,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();

  try {
    const db = dbFor(env);
    const current = await db.select().from(cashVoucher).where(eq(cashVoucher.id, voucherId)).get();
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    if (current.state !== "draft") {
      throw new MoneyError("voucher_not_editable", "only a draft voucher can be edited");
    }
    if (current.settlementMonth !== null) {
      throw new MoneyError("settled_month_locked", "settlement voucher is locked");
    }
    await assertBlowingMonthOpen(env, parseAccountingUnit(current.unit), current.createdAt);
    const action = current.kind === "receive" ? "record_money_in_voucher" : "record_payment_voucher";
    if (permissionLevel(session, action) !== "allow") return forbidden();

    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_voucher_amount", "edit payload must be an object");
    }
    const category = current.category as VoucherCategory;
    const kind = current.kind === "receive" ? "receive" : "pay";
    categorySpec(kind, category);
    const amount = Object.hasOwn(raw, "amount") ? parseVoucherAmount(raw.amount) : current.amount;
    const account = Object.hasOwn(raw, "account") ? parseAccount(raw.account) : parseAccount(current.account);
    const unit = Object.hasOwn(raw, "unit")
      ? parseAccountingUnit(raw.unit)
      : parseAccountingUnit(current.unit);
    const note = Object.hasOwn(raw, "note") ? textOrNull(raw.note) : current.note;
    if (unit === "blowing_machine" && current.unit !== "blowing_machine") {
      await assertBlowingMonthOpen(env, unit, current.createdAt);
    }

    let lines = await db
      .select()
      .from(cashVoucherLine)
      .where(eq(cashVoucherLine.cashVoucherId, current.id))
      .all();
    let linesChanged = false;

    if (kind === "receive" && category === "customer_receipt") {
      if (Object.hasOwn(raw, "allocations") || Object.hasOwn(raw, "orderId")) {
        const next = parseOrderAllocations(raw, amount);
        assertAllocationsWithinAmount(amount, next);
        if (current.partnerId === null) throw new MoneyError("invalid_customer", "voucher needs a partner");
        await assertOrderTargetsValid(env, current.partnerId, next);
        await db.delete(cashVoucherLine).where(eq(cashVoucherLine.cashVoucherId, current.id));
        for (const line of next) {
          await db.insert(cashVoucherLine).values({
            id: crypto.randomUUID(),
            cashVoucherId: current.id,
            referenceType: line.referenceType,
            referenceId: line.referenceId,
            allocatedAmount: line.allocatedAmount,
            createdAt: now,
            updatedAt: now,
          });
        }
        lines = [];
        linesChanged = true;
      } else {
        const allocated = lines.reduce((sum, line) => sum + line.allocatedAmount, 0);
        if (allocated > amount) {
          throw new MoneyError(
            "allocation_exceeds_amount",
            `existing allocations ${allocated} exceed the new amount ${amount}`,
          );
        }
      }
    } else if (kind === "receive") {
      if (Object.hasOwn(raw, "allocations") || Object.hasOwn(raw, "orderId")) {
        const next = parseOrderAllocations(raw, amount);
        if (next.length > 0) {
          throw new MoneyError("invalid_allocation", `${category} carries no allocation`);
        }
      }
    } else if (category === "customer_refund") {
      const line = lines[0];
      if (!line) throw new MoneyError("refund_target_missing", "the refund target is missing");
      if (amount !== current.amount) {
        if (current.partnerId === null) {
          throw new MoneyError("invalid_partner", "the refund has no customer");
        }
        const credit = await refundCreditFor(
          env,
          current.partnerId,
          line.referenceType as VoucherLineInput["referenceType"],
          line.referenceId,
        );
        if (amount > credit) {
          throw new MoneyError(
            "over_refund_exceeds_credit",
            `refunding ${amount} exceeds the ${credit} still available`,
          );
        }
        await db
          .update(cashVoucherLine)
          .set({ allocatedAmount: amount, updatedAt: now })
          .where(eq(cashVoucherLine.id, line.id));
        linesChanged = true;
      }
    } else if (Object.hasOwn(raw, "allocations") || Object.hasOwn(raw, "orderId")) {
      throw new MoneyError("invalid_allocation", `${category} carries no allocation`);
    }

    await db
      .update(cashVoucher)
      .set({ amount, account, unit, note, updatedAt: now })
      .where(eq(cashVoucher.id, current.id));

    if (amount !== current.amount) {
      await recordChange(env, session.actor, {
        entity: "cash_voucher",
        entityId: current.id,
        field: "amount",
        before: String(current.amount),
        after: String(amount),
      });
    }
    if (account !== current.account) {
      await recordChange(env, session.actor, {
        entity: "cash_voucher",
        entityId: current.id,
        field: "account",
        before: current.account,
        after: account,
      });
    }
    if (unit !== current.unit) {
      await recordChange(env, session.actor, {
        entity: "cash_voucher",
        entityId: current.id,
        field: "unit",
        before: current.unit,
        after: unit,
      });
    }
    if (note !== current.note) {
      await recordChange(env, session.actor, {
        entity: "cash_voucher",
        entityId: current.id,
        field: "note",
        before: current.note,
        after: note,
      });
    }
    if (linesChanged) {
      await recordChange(env, session.actor, {
        entity: "cash_voucher",
        entityId: current.id,
        field: "allocation",
        before: "previous",
        after: "edited",
      });
    }

    const updated = await db.select().from(cashVoucher).where(eq(cashVoucher.id, current.id)).get();
    if (!updated) throw new MoneyError("voucher_not_found", voucherId);
    return json({ voucher: await buildVoucherView(env, updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export type VoucherPage = {
  rows: VoucherRow[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export async function listVoucherPage(
  env: Env,
  kind: VoucherKind,
  state: LedgerFilter,
  query: string,
  page: PageQuery,
  span: TimeSpan = "all",
  now: Date = new Date(),
): Promise<VoucherPage> {
  const rows = await listCashVouchers(env);
  return paginate(filterLedger(rows, kind, state, query, span, now), page);
}

export async function listVouchersRoute(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") !== "allow") return forbidden();
  try {
    const url = new URL(request.url);
    const rawKind = url.searchParams.get("kind") ?? "";
    if (rawKind !== "receive" && rawKind !== "pay") {
      throw new MoneyError("invalid_kind", `${rawKind} is not a voucher kind`);
    }
    const rawState = url.searchParams.get("state") ?? "all";
    let state: LedgerFilter = "all";
    if (rawState !== "all") {
      if (!(VOUCHER_STATES as readonly string[]).includes(rawState)) {
        throw new MoneyError("invalid_voucher_state", `${rawState} is not a voucher state`);
      }
      state = rawState as LedgerFilter;
    }
    const page = parsePageQuery(url.searchParams);
    const query = url.searchParams.get("q")?.trim() ?? "";
    const rawSpan = url.searchParams.get("span") ?? "all";
    if (!(TIME_SPAN_IDS as readonly string[]).includes(rawSpan)) {
      throw new MoneyError("invalid_span", `${rawSpan} is not a time span`);
    }
    return json(
      await listVoucherPage(env, rawKind, state, query, page, rawSpan as TimeSpan),
      200,
    );
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function approveVoucher(
  env: Env,
  request: Request,
  voucherId: string,
  now: Date = new Date(),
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
    await assertBlowingMonthOpen(env, parseAccountingUnit(current.unit), current.createdAt);
    if (current.category === "customer_refund") {
      const lines = await db
        .select()
        .from(cashVoucherLine)
        .where(eq(cashVoucherLine.cashVoucherId, current.id))
        .all();
      const line = lines[0];
      if (!line) throw new MoneyError("refund_target_missing", "the refund target is missing");
      if (current.partnerId === null) {
        throw new MoneyError("invalid_partner", "the refund has no customer");
      }
      const credit = await refundCreditFor(
        env,
        current.partnerId,
        line.referenceType as VoucherLineInput["referenceType"],
        line.referenceId,
      );
      if (current.amount > credit) {
        throw new MoneyError(
          "over_refund_exceeds_credit",
          `refunding ${current.amount} exceeds the ${credit} still available`,
        );
      }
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
  now: Date = new Date(),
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
    await assertBlowingMonthOpen(env, parseAccountingUnit(current.unit), current.createdAt);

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
    await assertBlowingMonthOpen(env, parseAccountingUnit(voucher.unit), voucher.createdAt);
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

export async function createCashPaymentVoucher(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_category", "a payment voucher names its category");
    }
    const category = parseCategoryOf("pay", raw.category, true);
    const spec = categorySpec("pay", category);
    const action = category === "supplier_payment" ? "record_supplier_payment" : "record_payment_voucher";
    if (permissionLevel(session, action) !== "allow") return forbidden();

    const amount = parseVoucherAmount(raw.amount);
    const account = parseAccount(raw.account);
    const unit = parseAccountingUnit(raw.unit);
    const note = textOrNull(raw.note);
    await assertBlowingMonthOpen(env, unit, now);
    const partnerId = typeof raw.partnerId === "string" ? raw.partnerId.trim() : "";
    const employeeId = typeof raw.employeeId === "string" ? raw.employeeId.trim() : "";

    let partner: string | null = null;
    let employee: string | null = null;

    if (spec.party === "employee") {
      if (employeeId === "") {
        throw new MoneyError("invalid_employee", "a salary voucher names the employee");
      }
      if (partnerId !== "") {
        throw new MoneyError("invalid_partner", "a salary voucher carries no partner");
      }
      const person = await readEmployee(env, employeeId);
      if (!person) throw new MoneyError("invalid_employee", `${employeeId} is not an employee`);
      employee = person.id;
    } else if (spec.party === "supplier") {
      if (partnerId === "") {
        throw new MoneyError("invalid_partner", "a supplier payment names the supplier");
      }
      if (employeeId !== "") {
        throw new MoneyError("invalid_employee", "a supplier payment carries no employee");
      }
      const found = await readPartner(env, partnerId);
      if (!found || !found.isSupplier) {
        throw new MoneyError("invalid_partner", `${partnerId} is not a supplier`);
      }
      partner = found.id;
    } else {
      if (employeeId !== "") {
        throw new MoneyError("invalid_employee", "this category carries no employee");
      }
      if (partnerId !== "") {
        const found = await readPartner(env, partnerId);
        if (!found) throw new MoneyError("invalid_partner", `${partnerId} names no partner`);
        partner = found.id;
      }
    }

    const state = initialVoucherState(session.role, category);
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "PC" },
      requestId: `cash-voucher:${id}`,
    });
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
