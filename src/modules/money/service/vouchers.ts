import { listEmployeeNames, readEmployeeById } from "../../access/public.ts";
import {
  assertAllocationsWithinAmount,
  assertBlowingMonthOpen,
  categorySpec,
  computeUnallocatedAmount,
  createVoucherRecord,
  deleteVoucherLineById,
  filterLedger,
  initialVoucherState,
  insertVoucherLine,
  listAllVoucherLines,
  listAllVoucherRows,
  listFilmSaleAllocations,
  listUnallocatedCustomerReceipts,
  listVoucherLines,
  MoneyError,
  paginate,
  parseAccount,
  parseAccountingUnit,
  parseCategoryOf,
  parsePageQuery,
  parseVoucherAmount,
  parseVoucherState,
  readFilmSaleRecord,
  readVoucherLine,
  readVoucherRow,
  refundedByVoucherMap,
  refundedForVoucher,
  replaceVoucherLines,
  TIME_SPAN_IDS,
  LEDGER_FILTER_STATES,
  updateVoucherDraftFields,
  updateVoucherLineAmount,
  updateVoucherStateRow,
  type CashVoucherRow,
  type CategorySpec,
  type LedgerFilter,
  type LedgerRow,
  type PageQuery,
  type TimeSpan,
  type VoucherCategory,
  type VoucherHistoryEntry,
  type VoucherKind,
  type VoucherLineInput,
  type VoucherView,
} from "../../cash/public.ts";
import {
  listPartners,
  partnerLegalName,
  readCustomer,
  readPartner,
} from "../../catalog/public.ts";
import { listChanges, recordChange, textOrNull, type Env } from "../../platform/public.ts";
import { readOrderCodes, readOrderSnapshot } from "../../sales/public.ts";
import { readSupplierDocumentCodes } from "../../supply/public.ts";
import { assertSupplierTargetsValid, parseSupplierAllocations } from "./payables.ts";
import { refundCreditFor } from "./refund-credit.ts";
import { forbidden, json, permissionLevel, readJson, sessionFor, unauthorized } from "./session.ts";

export async function remainingRefundCredit(
  env: Env,
  partnerId: string | null,
  reference: { referenceType: string; referenceId: string },
  excludeVoucherId = "",
): Promise<number> {
  if (partnerId === null) {
    throw new MoneyError("invalid_partner", "the refund has no customer");
  }
  return refundCreditFor(
    env,
    partnerId,
    reference.referenceType as VoucherLineInput["referenceType"],
    reference.referenceId,
    excludeVoucherId,
  );
}

export function moneyFail(error: MoneyError): Response {
  if (error.code === "voucher_not_found" || error.code === "order_not_found" || error.code === "film_sale_not_found") {
    return json({ error: error.code }, 404);
  }
  if (error.code === "no_permission_refund") return json({ error: error.code }, 403);
  return json({ error: error.code }, 400);
}

async function resolveReferenceCodes(
  env: Env,
  lines: readonly { referenceType: string; referenceId: string }[],
): Promise<Map<string, string>> {
  const orderIds = lines
    .filter((line) => line.referenceType === "sales_order")
    .map((line) => line.referenceId);
  const out = new Map<string, string>();
  const orderCodes = await readOrderCodes(env, orderIds);
  for (const [id, code] of orderCodes) out.set(`sales_order:${id}`, code);
  for (const [key, code] of await readSupplierDocumentCodes(env, lines)) out.set(key, code);
  for (const line of lines) {
    if (line.referenceType === "cash_voucher") {
      const voucher = await readVoucherRow(env, line.referenceId);
      if (voucher) out.set(`cash_voucher:${line.referenceId}`, voucher.code);
    }
  }
  return out;
}

export async function buildVoucherView(
  env: Env,
  row: CashVoucherRow,
): Promise<VoucherView> {
  const lines = await listVoucherLines(env, row.id);
  const allocatedAmount = lines.reduce((sum, entry) => sum + entry.allocatedAmount, 0);
  const refunded = row.kind === "receive" ? await refundedForVoucher(env, row.id) : 0;
  const unallocatedAmount =
    row.state === "cancel" ? 0 : computeUnallocatedAmount(row.amount, allocatedAmount, refunded);
  const [partner, employee, creator, poster, refCodes] = await Promise.all([
    row.partnerId === null ? null : readPartner(env, row.partnerId),
    row.employeeId === null ? null : readEmployeeById(env, row.employeeId),
    readEmployeeById(env, row.createdBy),
    row.postedBy === null ? null : readEmployeeById(env, row.postedBy),
    resolveReferenceCodes(env, lines),
  ]);
  const lineViews = lines.map((line) => {
    const referenceType = line.referenceType as VoucherLineInput["referenceType"];
    return {
      id: line.id,
      referenceType,
      referenceId: line.referenceId,
      referenceCode: refCodes.get(`${referenceType}:${line.referenceId}`) ?? null,
      allocatedAmount: line.allocatedAmount,
    };
  });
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

export function parseFilmSaleAllocations(raw: Record<string, unknown>): VoucherLineInput[] {
  if (raw.allocations === undefined) return [];
  if (!Array.isArray(raw.allocations)) {
    throw new MoneyError("invalid_allocation", "allocations is a list");
  }
  return raw.allocations.map((entry) => {
    if (entry === null || typeof entry !== "object") {
      throw new MoneyError("invalid_allocation", "an allocation line must be an object");
    }
    const item = entry as Record<string, unknown>;
    const referenceId = typeof item.referenceId === "string" ? item.referenceId.trim() : "";
    if (item.referenceType !== "film_sale" || referenceId === "") {
      throw new MoneyError("invalid_allocation", "a film receipt allocates to a film sale");
    }
    const amount = item.allocatedAmount;
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) {
      throw new MoneyError("invalid_voucher_amount", "an allocation is a whole amount above zero");
    }
    return { referenceType: "film_sale", referenceId, allocatedAmount: amount };
  });
}

export async function assertFilmSaleTargetsValid(
  env: Env,
  partnerId: string,
  allocations: readonly VoucherLineInput[],
  excludeVoucherId: string | null,
): Promise<void> {
  const targets = allocations.filter((line) => line.referenceType === "film_sale");
  if (targets.length === 0) return;
  const [sales, posted] = await Promise.all([
    Promise.all(targets.map((line) => readFilmSaleRecord(env, line.referenceId))),
    listFilmSaleAllocations(env),
  ]);
  const committed = new Map<string, number>();
  for (const line of posted) {
    if (line.voucherId === excludeVoucherId) continue;
    committed.set(line.referenceId, (committed.get(line.referenceId) ?? 0) + line.allocatedAmount);
  }
  for (const [index, line] of targets.entries()) {
    const sale = sales[index];
    if (!sale) throw new MoneyError("film_sale_not_found", `${line.referenceId} names no film sale`);
    if (sale.state !== "posted") {
      throw new MoneyError("invalid_film_sale_state", `${sale.code} is not posted`);
    }
    if (sale.partnerId !== partnerId) {
      throw new MoneyError("invalid_allocation", `${sale.code} belongs to another partner`);
    }
    const used = committed.get(line.referenceId) ?? 0;
    if (used + line.allocatedAmount > Number(sale.total)) {
      throw new MoneyError(
        "allocation_exceeds_payable",
        `${sale.code} has ${Math.max(0, Number(sale.total) - used)} left to collect`,
      );
    }
    committed.set(line.referenceId, used + line.allocatedAmount);
  }
}

async function resolveCounterparty(
  env: Env,
  spec: CategorySpec,
  raw: Record<string, unknown>,
): Promise<{ partnerId: string | null; employeeId: string | null }> {
  const partnerId = textOrNull(raw.partnerId);
  const employeeId = textOrNull(raw.employeeId);
  if (spec.party === "employee" || spec.party === "employee_optional") {
    if (employeeId === null && spec.party === "employee") {
      throw new MoneyError("invalid_employee", `${spec.code} names the employee`);
    }
    if (partnerId !== null) throw new MoneyError("invalid_partner", `${spec.code} carries no partner`);
    if (employeeId === null) return { partnerId: null, employeeId: null };
    const person = await readEmployeeById(env, employeeId);
    if (!person) throw new MoneyError("invalid_employee", `${employeeId} is not an employee`);
    return { partnerId: null, employeeId: person.id };
  }
  if (employeeId !== null) throw new MoneyError("invalid_employee", `${spec.code} carries no employee`);
  if (spec.party === "none") {
    if (partnerId !== null) throw new MoneyError("invalid_partner", `${spec.code} carries no partner`);
    return { partnerId: null, employeeId: null };
  }
  if (partnerId === null) {
    if (spec.party === "partner_optional") return { partnerId: null, employeeId: null };
    throw new MoneyError("invalid_partner", `${spec.code} names the ${spec.party}`);
  }
  const found = await readPartner(env, partnerId);
  if (!found || !found.active || (spec.party === "supplier" && !found.isSupplier)) {
    throw new MoneyError("invalid_partner", `${partnerId} is no active ${spec.party} for ${spec.code}`);
  }
  return { partnerId: found.id, employeeId: null };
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
    let employeeId: string | null = null;
    if (spec.party === "customer") {
      const rawPartner = textOrNull(raw.partnerId) ?? "";
      if (rawPartner === "") throw new MoneyError("invalid_customer", "voucher needs a partner");
      if (textOrNull(raw.employeeId) !== null) {
        throw new MoneyError("invalid_employee", `${category} carries no employee`);
      }
      const customer = await readCustomer(env, rawPartner);
      if (!customer || !customer.active) {
        throw new MoneyError("invalid_customer", `${rawPartner} is no active customer`);
      }
      if (!ownCustomer(session.role, session.employeeId, customer.salespersonId)) {
        return forbidden();
      }
      partnerId = customer.id;
    } else {
      ({ partnerId, employeeId } = await resolveCounterparty(env, spec, raw));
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
    } else if (spec.allocation === "film_sale") {
      allocations = parseFilmSaleAllocations(raw);
      assertAllocationsWithinAmount(amount, allocations);
      if (partnerId === null) throw new MoneyError("invalid_customer", "voucher needs a partner");
      await assertFilmSaleTargetsValid(env, partnerId, allocations, null);
    } else if (
      (typeof raw.orderId === "string" && raw.orderId.trim() !== "") ||
      (Array.isArray(raw.allocations) && raw.allocations.length > 0)
    ) {
      throw new MoneyError("invalid_allocation", `${category} carries no allocation`);
    }

    const state = initialVoucherState(session.role, category, "receive");
    const stored = await createVoucherRecord(
      env,
      session.actor,
      {
        kind: "receive",
        category,
        partnerId,
        employeeId,
        account,
        unit,
        amount,
        state,
        note,
        createdBy: session.employeeId,
        postedBy: state === "posted" ? session.employeeId : null,
        postedAt: state === "posted" ? now : null,
        settlementMonth: null,
        allocations,
      },
      now,
    );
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
    const row = await readVoucherRow(env, voucherId);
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
    const current = await readVoucherRow(env, voucherId);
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

    const lines = await listVoucherLines(env, current.id);
    let linesChanged = false;

    if (kind === "receive" && category === "customer_receipt") {
      if (Object.hasOwn(raw, "allocations") || Object.hasOwn(raw, "orderId")) {
        const next = parseOrderAllocations(raw, amount);
        assertAllocationsWithinAmount(amount, next);
        if (current.partnerId === null) throw new MoneyError("invalid_customer", "voucher needs a partner");
        await assertOrderTargetsValid(env, current.partnerId, next);
        await replaceVoucherLines(env, current.id, next, now);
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
    } else if (kind === "receive" && category === "film_sale_receipt") {
      if (Object.hasOwn(raw, "allocations") || Object.hasOwn(raw, "orderId")) {
        const next = parseFilmSaleAllocations(raw);
        assertAllocationsWithinAmount(amount, next);
        if (current.partnerId === null) throw new MoneyError("invalid_customer", "voucher needs a partner");
        await assertFilmSaleTargetsValid(env, current.partnerId, next, current.id);
        await replaceVoucherLines(env, current.id, next, now);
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
        const credit = await remainingRefundCredit(env, current.partnerId, line, current.id);
        if (amount > credit) {
          throw new MoneyError(
            "over_refund_exceeds_credit",
            `refunding ${amount} exceeds the ${credit} still available`,
          );
        }
        await updateVoucherLineAmount(env, line.id, amount, now);
        linesChanged = true;
      }
    } else if (category === "supplier_payment") {
      if (Object.hasOwn(raw, "allocations")) {
        const next = parseSupplierAllocations(raw);
        assertAllocationsWithinAmount(amount, next);
        if (current.partnerId === null) throw new MoneyError("invalid_partner", "voucher needs a supplier");
        await assertSupplierTargetsValid(env, current.partnerId, next, current.id);
        await replaceVoucherLines(env, current.id, next, now);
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
    } else if (Object.hasOwn(raw, "allocations") || Object.hasOwn(raw, "orderId")) {
      throw new MoneyError("invalid_allocation", `${category} carries no allocation`);
    }

    await updateVoucherDraftFields(env, current.id, { amount, account, unit, note }, now);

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

    const updated = await readVoucherRow(env, current.id);
    if (!updated) throw new MoneyError("voucher_not_found", voucherId);
    return json({ voucher: await buildVoucherView(env, updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

type VoucherPage = {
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
      if (!(LEDGER_FILTER_STATES as readonly string[]).includes(rawState)) {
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
    const current = await readVoucherRow(env, voucherId);
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    if (current.state !== "draft" && current.state !== "unapproved") {
      throw new MoneyError("invalid_voucher_state", "only draft vouchers can be posted");
    }
    if (current.state === "unapproved" && current.kind !== "pay") {
      throw new MoneyError("invalid_voucher_state", "only unapproved payments can be approved");
    }
    if (current.state === "unapproved") {
      if (permissionLevel(session, "approve_payment_voucher") !== "allow") return forbidden();
      if (current.createdBy === session.employeeId) {
        throw new MoneyError("voucher_self_approval", "the creator cannot approve their own payment");
      }
    }
    if (current.category === "customer_refund" && permissionLevel(session, "approve_cash_refund") !== "allow") {
      throw new MoneyError("no_permission_refund", "only director approves customer refund");
    }
    if (current.state === "draft" && current.settlementMonth !== null) {
      throw new MoneyError("settled_month_locked", "settlement voucher is locked");
    }
    await assertBlowingMonthOpen(env, parseAccountingUnit(current.unit), current.createdAt);
    if (current.category === "customer_refund") {
      const lines = await listVoucherLines(env, current.id);
      const line = lines[0];
      if (!line) throw new MoneyError("refund_target_missing", "the refund target is missing");
      const credit = await remainingRefundCredit(env, current.partnerId, line, current.id);
      if (current.amount > credit) {
        throw new MoneyError(
          "over_refund_exceeds_credit",
          `refunding ${current.amount} exceeds the ${credit} still available`,
        );
      }
    }
    if (current.partnerId !== null) {
      const partner = await readPartner(env, current.partnerId);
      if (!partner || !partner.active) {
        throw new MoneyError("invalid_partner", `${current.partnerId} is no active partner`);
      }
      const lines = (await listVoucherLines(env, current.id)).map((line) => ({
        referenceType: line.referenceType as VoucherLineInput["referenceType"],
        referenceId: line.referenceId,
        allocatedAmount: line.allocatedAmount,
      }));
      await assertOrderTargetsValid(env, current.partnerId, lines);
      await assertSupplierTargetsValid(env, current.partnerId, lines, current.id);
      await assertFilmSaleTargetsValid(env, current.partnerId, lines, current.id);
    }
    await updateVoucherStateRow(
      env,
      current.id,
      { state: "posted", postedBy: session.employeeId, postedAt: now },
      now,
    );
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: current.id,
      field: "state",
      before: current.state,
      after: "posted",
    });
    const updated = await readVoucherRow(env, current.id);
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
    const current = await readVoucherRow(env, voucherId);
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    if (current.state === "cancel") {
      throw new MoneyError("invalid_voucher_state", "voucher is already cancelled");
    }
    if (current.category === "scrap_sale") {
      throw new MoneyError("scrap_sale_linked", `${current.code} belongs to a scrap sale; cancel it from Kho`);
    }
    if (current.settlementMonth !== null && current.state !== "unapproved") {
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
    } else if (current.state === "unapproved") {
      if (permissionLevel(session, "approve_payment_voucher") !== "allow") return forbidden();
      if (reason === null) {
        throw new MoneyError("missing_reason", "cancelling an unapproved voucher requires a reason");
      }
    } else {
      if (permissionLevel(session, "submit_money_in_voucher") !== "allow") return forbidden();
      if (reason === null) {
        throw new MoneyError("missing_reason", "cancelling a posted voucher requires a reason");
      }
    }

    await updateVoucherStateRow(env, current.id, { state: "cancel" }, now);
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: current.id,
      field: "state",
      before: current.state,
      after: "cancel",
      ...(reason ? { reason } : {}),
    });
    const updated = await readVoucherRow(env, current.id);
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
    const current = await readVoucherRow(env, voucherId);
    if (!current) throw new MoneyError("voucher_not_found", `${voucherId} not found`);
    const customerReceipt = current.kind === "receive" && current.category === "customer_receipt";
    const filmReceipt = current.kind === "receive" && current.category === "film_sale_receipt";
    const supplierPayment = current.kind === "pay" && current.category === "supplier_payment";
    if (current.state !== "posted" || !(customerReceipt || filmReceipt || supplierPayment) || current.partnerId === null) {
      throw new MoneyError(
        "invalid_voucher_state",
        "only posted customer receipts, film sale receipts, and supplier payments can be allocated",
      );
    }
    await assertBlowingMonthOpen(env, parseAccountingUnit(current.unit), current.createdAt);
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_allocation", "allocation payload required");
    }
    const allocatedAmount = parseVoucherAmount(raw.allocatedAmount);
    let target: VoucherLineInput;
    if (customerReceipt) {
      const orderId = typeof raw.orderId === "string" ? raw.orderId.trim() : "";
      if (orderId === "") throw new MoneyError("invalid_allocation", "target orderId required");
      target = { referenceType: "sales_order", referenceId: orderId, allocatedAmount };
    } else if (filmReceipt) {
      const [parsed] = parseFilmSaleAllocations({
        allocations: [{ referenceType: "film_sale", referenceId: raw.referenceId, allocatedAmount }],
      });
      if (!parsed) throw new MoneyError("invalid_allocation", "target film sale required");
      target = parsed;
    } else {
      const [parsed] = parseSupplierAllocations({
        allocations: [{ referenceType: raw.referenceType, referenceId: raw.referenceId, allocatedAmount }],
      });
      if (!parsed) throw new MoneyError("invalid_allocation", "target document required");
      target = parsed;
    }

    const view = await buildVoucherView(env, current);
    if (allocatedAmount > view.unallocatedAmount) {
      throw new MoneyError(
        "allocation_exceeds_amount",
        `requested ${allocatedAmount} exceeds unallocated ${view.unallocatedAmount}`,
      );
    }
    if (customerReceipt) await assertOrderTargetsValid(env, current.partnerId, [target]);
    else if (filmReceipt) await assertFilmSaleTargetsValid(env, current.partnerId, [target], null);
    else await assertSupplierTargetsValid(env, current.partnerId, [target], null);

    await insertVoucherLine(env, current.id, target);
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: current.id,
      field: "allocation",
      before: null,
      after: `${target.referenceId}:${allocatedAmount}`,
    });
    const fresh = await readVoucherRow(env, current.id);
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
    const line = await readVoucherLine(env, lineId);
    if (!line) throw new MoneyError("voucher_not_found", `${lineId} allocation line not found`);
    const voucher = await readVoucherRow(env, line.cashVoucherId);
    if (!voucher) throw new MoneyError("voucher_not_found", line.cashVoucherId);
    if (voucher.state === "cancel") {
      throw new MoneyError("invalid_voucher_state", "cannot unlink a cancelled voucher");
    }
    if (voucher.state === "unapproved") {
      throw new MoneyError("invalid_voucher_state", "cannot unlink an unapproved voucher");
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

    await deleteVoucherLineById(env, line.id);
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: voucher.id,
      field: "allocation_unlink",
      before: `${line.referenceType}:${line.referenceId}:${line.allocatedAmount}`,
      after: null,
      ...(reason ? { reason } : {}),
    });
    const updated = await readVoucherRow(env, voucher.id);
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

type VoucherRow = LedgerRow;

export async function listCashVouchers(env: Env): Promise<VoucherRow[]> {
  const rows = await listAllVoucherRows(env);
  if (rows.length === 0) return [];
  const [lines, refundedBy, partnerList, peopleList] = await Promise.all([
    listAllVoucherLines(env),
    refundedByVoucherMap(env),
    listPartners(env),
    listEmployeeNames(env),
  ]);
  const partners = new Map(partnerList.map((partner) => [partner.id, partner.name]));
  const people = new Map(peopleList.map((person) => [person.id, person.name]));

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
    const { partnerId, employeeId } = await resolveCounterparty(env, spec, raw);
    let allocations: VoucherLineInput[] = [];
    if (spec.allocation === "supplier_document") {
      allocations = parseSupplierAllocations(raw);
      assertAllocationsWithinAmount(amount, allocations);
      if (partnerId === null) throw new MoneyError("invalid_partner", "voucher needs a supplier");
      await assertSupplierTargetsValid(env, partnerId, allocations, null);
    } else if (Array.isArray(raw.allocations) && raw.allocations.length > 0) {
      throw new MoneyError("invalid_allocation", `${category} carries no allocation`);
    }

    const state = initialVoucherState(session.role, category, "pay");
    const stored = await createVoucherRecord(
      env,
      session.actor,
      {
        kind: "pay",
        category,
        partnerId,
        employeeId,
        account,
        unit,
        amount,
        state,
        note,
        createdBy: session.employeeId,
        postedBy: state === "posted" ? session.employeeId : null,
        postedAt: state === "posted" ? now : null,
        settlementMonth: null,
        allocations,
      },
      now,
    );
    return json({ voucher: await buildVoucherView(env, stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}
