import type { Env } from "../../platform/public.ts";
import {
  parseAccount,
  parseAccountingUnit,
  parseVoucherState,
  type FinancialAccount,
  type VoucherCategory,
  type VoucherKind,
  type VoucherState,
} from "../model/voucher.ts";

export type BlowingRow = {
  id: string;
  code: string;
  kind: VoucherKind;
  category: VoucherCategory;
  account: FinancialAccount;
  unit: "blowing_machine";
  amount: number;
  note: string | null;
  state: VoucherState;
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

export type BlowingBoard = {
  fund: number;
  months: BlowingMonth[];
  rows: BlowingRow[];
};

const MONTH_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
});

function monthOf(at: Date): string {
  const parts = MONTH_FORMAT.formatToParts(at);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  return `${year}-${month}`;
}

type Row = {
  id: string;
  code: string;
  kind: string;
  category: string;
  account: string;
  amount: number;
  note: string | null;
  settlement_month: string | null;
  created_at: number;
};

/**
 * The blowing machine keeps its own profit and loss. Operating totals skip settlement
 * transfers; the fund counts every posted blowing voucher, settlements included.
 */
export async function blowingBoard(env: Env): Promise<BlowingBoard> {
  const result = await env.DB.prepare(
    "select id, code, kind, category, account, amount, note, settlement_month, created_at " +
      "from cash_voucher where unit = 'blowing_machine' and state = 'posted' " +
      "order by created_at desc",
  ).all<Row>();
  const rows: BlowingRow[] = (result.results ?? []).map((raw) => {
    const createdAt = new Date(Number(raw.created_at) * 1000);
    return {
      id: raw.id,
      code: raw.code,
      kind: raw.kind === "receive" ? "receive" : "pay",
      category: raw.category as VoucherCategory,
      account: parseAccount(raw.account),
      unit: parseAccountingUnit("blowing_machine") as "blowing_machine",
      amount: Number(raw.amount),
      note: raw.note,
      state: parseVoucherState("posted"),
      settlement: raw.settlement_month !== null,
      createdAt: createdAt.toISOString(),
      month: raw.settlement_month ?? monthOf(createdAt),
    };
  });

  let fund = 0;
  const byMonth = new Map<string, BlowingMonth>();
  for (const row of rows) {
    fund += row.kind === "receive" ? row.amount : -row.amount;
    if (row.settlement) continue;
    const entry = byMonth.get(row.month) ?? { month: row.month, revenue: 0, expense: 0, result: 0 };
    if (row.kind === "receive") entry.revenue += row.amount;
    else entry.expense += row.amount;
    entry.result = entry.revenue - entry.expense;
    byMonth.set(row.month, entry);
  }

  return {
    fund,
    months: [...byMonth.values()].sort((left, right) => right.month.localeCompare(left.month)),
    rows,
  };
}
