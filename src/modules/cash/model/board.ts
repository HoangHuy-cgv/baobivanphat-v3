import type { FinancialAccount, VoucherCategory, VoucherKind, VoucherState } from "./voucher.ts";

export type MoneyRole = "director" | "accountant";

export type LedgerRow = {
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

export type BlowingLine = {
  id: string;
  code: string;
  kind: VoucherKind;
  category: VoucherCategory;
  account: FinancialAccount;
  unit: "blowing_machine";
  amount: number;
  note: string | null;
  state: "posted";
  settlement: boolean;
  createdAt: string;
  month: string;
};

export type BlowingMonth = {
  month: string;
  revenue: number;
  expense: number;
  result: number;
};

export type ReceivableOrder = {
  id: string;
  code: string;
  createdAt: string;
  state: string;
  amountToCollect: number;
  paid: number;
  receivable: number;
};

export type ReceivablePartner = {
  partnerId: string;
  code: string;
  name: string;
  role: "customer" | "supplier" | "both";
  totalBilled: number;
  totalPaid: number;
  receivable: number;
  orders: ReceivableOrder[];
};

export type MoneyBoard = {
  receivables: { total: number; partners: ReceivablePartner[] };
  vouchers: LedgerRow[];
  blowing: { fund: number; months: BlowingMonth[]; rows: BlowingLine[] };
};

export type ReceivableLine =
  | { level: "partner"; partner: ReceivablePartner }
  | { level: "order"; partnerId: string; order: ReceivableOrder };

export const LEDGER_FILTER_STATES = ["draft", "unapproved", "posted", "cancel"] as const;

export type LedgerFilter = "all" | (typeof LEDGER_FILTER_STATES)[number];

export type LedgerAction =
  | { type: "post"; voucherId: string }
  | { type: "cancel"; voucherId: string; reason: "optional" | "required" }
  | {
      type: "allocate";
      voucherId: string;
      remaining: number;
      orders: readonly { id: string; code: string; receivable: number }[];
    };

export type BlowingAction = { type: "cancel"; voucherId: string; reason: "required" };

export type BlowingSlice = {
  month: string;
  months: readonly string[];
  totals: { revenue: number; expense: number; result: number; fund: number };
  rows: readonly BlowingLine[];
};

const MONTH_PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
});

function needleOf(query: string): string {
  return query.trim().toLowerCase();
}

function includesNeedle(needle: string, values: readonly (string | null)[]): boolean {
  return values.some((value) => value !== null && value.toLowerCase().includes(needle));
}

function sortMonths(ids: readonly string[]): string[] {
  return [...ids].sort((left, right) => (left < right ? 1 : left > right ? -1 : 0));
}

export function hoChiMinhMonth(now: Date): string {
  const parts = MONTH_PARTS.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  return `${year}-${month}`;
}

export const TIME_SPAN_IDS = ["today", "week", "month", "all"] as const;

export type TimeSpan = (typeof TIME_SPAN_IDS)[number];

const ICT_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function ictMidnight(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - 7 * 60 * 60 * 1000;
}

export function spanStartMs(span: TimeSpan, now: Date): number | null {
  if (span === "all") return null;
  if (span === "week") return now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const [year, month, day] = ICT_DAY.format(now).split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined) return null;
  if (span === "today") return ictMidnight(year, month, day);
  return ictMidnight(year, month, 1);
}

export function inSpan(iso: string, span: TimeSpan, now: Date): boolean {
  const start = spanStartMs(span, now);
  if (start === null) return true;
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return true;
  return at >= start;
}

export function narrowPartners(
  partners: readonly ReceivablePartner[],
  span: TimeSpan,
  now: Date,
): ReceivablePartner[] {
  if (span === "all") return [...partners];
  const next: ReceivablePartner[] = [];
  for (const partner of partners) {
    const orders = partner.orders.filter((order) => inSpan(order.createdAt, span, now));
    if (orders.length === 0) continue;
    next.push({ ...partner, orders });
  }
  return next;
}

export function postedAmount(rows: readonly LedgerRow[], kind: VoucherKind): number {
  return rows.reduce(
    (sum, row) => sum + (row.kind === kind && row.state === "posted" ? row.amount : 0),
    0,
  );
}

export function receivableLines(
  partners: readonly ReceivablePartner[],
  openPartnerId: string | null,
  query: string,
): readonly ReceivableLine[] {
  const needle = needleOf(query);
  const lines: ReceivableLine[] = [];
  for (const partner of partners) {
    const partnerHit = needle === "" || includesNeedle(needle, [partner.name, partner.code]);
    const matchingOrders =
      needle === ""
        ? []
        : partner.orders.filter((order) => includesNeedle(needle, [order.code]));
    if (!partnerHit && matchingOrders.length === 0) continue;
    lines.push({ level: "partner", partner });
    const children = partner.partnerId === openPartnerId ? partner.orders : matchingOrders;
    for (const order of children) {
      lines.push({ level: "order", partnerId: partner.partnerId, order });
    }
  }
  return lines;
}

export function filterLedger(
  rows: readonly LedgerRow[],
  kind: VoucherKind,
  state: LedgerFilter,
  query: string,
  span: TimeSpan = "all",
  now: Date = new Date(),
): readonly LedgerRow[] {
  const needle = needleOf(query);
  return rows.filter((row) => {
    if (row.kind !== kind) return false;
    if (state !== "all" && row.state !== state) return false;
    if (!inSpan(row.createdAt, span, now)) return false;
    if (needle === "") return true;
    return includesNeedle(needle, [row.code, row.partnerName, row.employeeName, row.note]);
  });
}

export function blowingMonthIds(rows: readonly BlowingLine[]): readonly string[] {
  const seen = new Set<string>();
  for (const row of rows) seen.add(row.month);
  return sortMonths([...seen]);
}

export function sliceBlowing(
  blowing: MoneyBoard["blowing"],
  month: string | null,
  now: Date,
): BlowingSlice {
  const months = blowingMonthIds(blowing.rows);
  const selected = month ?? months[0] ?? hoChiMinhMonth(now);
  const listed = months.includes(selected) ? months : sortMonths([selected, ...months]);
  const entry = blowing.months.find((item) => item.month === selected);
  return {
    month: selected,
    months: listed,
    totals: {
      revenue: entry?.revenue ?? 0,
      expense: entry?.expense ?? 0,
      result: entry?.result ?? 0,
      fund: blowing.fund,
    },
    rows: blowing.rows.filter((row) => row.month === selected),
  };
}

export function ordersForPartner(
  partners: readonly ReceivablePartner[],
  partnerId: string,
): readonly ReceivableOrder[] {
  return partners.find((partner) => partner.partnerId === partnerId)?.orders ?? [];
}

export function refundReceipts(
  rows: readonly LedgerRow[],
  partnerId: string,
): readonly LedgerRow[] {
  return rows.filter(
    (row) =>
      row.kind === "receive" &&
      row.category === "customer_receipt" &&
      row.state === "posted" &&
      row.partnerId === partnerId &&
      row.unallocatedAmount > 0,
  );
}

export function ledgerActions(
  row: LedgerRow,
  role: MoneyRole,
  orders: readonly ReceivableOrder[],
): readonly LedgerAction[] {
  if (row.state === "cancel") return [];
  if (row.state === "draft") {
    const actions: LedgerAction[] = [];
    if (row.category !== "customer_refund" || role === "director") {
      actions.push({ type: "post", voucherId: row.id });
    }
    actions.push({ type: "cancel", voucherId: row.id, reason: "optional" });
    return actions;
  }
  const actions: LedgerAction[] = [{ type: "cancel", voucherId: row.id, reason: "required" }];
  if (
    row.kind === "receive" &&
    row.category === "customer_receipt" &&
    row.partnerId !== null &&
    row.unallocatedAmount > 0 &&
    orders.length > 0
  ) {
    actions.push({
      type: "allocate",
      voucherId: row.id,
      remaining: row.unallocatedAmount,
      orders: orders.map((order) => ({
        id: order.id,
        code: order.code,
        receivable: order.receivable,
      })),
    });
  }
  return actions;
}

export function blowingActions(row: BlowingLine): readonly BlowingAction[] {
  if (row.settlement) return [];
  return [{ type: "cancel", voucherId: row.id, reason: "required" }];
}
