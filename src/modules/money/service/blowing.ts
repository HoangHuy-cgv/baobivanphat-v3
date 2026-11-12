import type { Env } from "../../platform/public.ts";
import {
  listPostedBlowingRows,
  parseAccount,
  parseAccountingUnit,
  parseVoucherState,
  type FinancialAccount,
  type VoucherCategory,
  type VoucherKind,
  type VoucherState,
} from "../../cash/public.ts";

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

export async function blowingBoard(env: Env): Promise<BlowingBoard> {
  const rawRows = await listPostedBlowingRows(env);
  const rows: BlowingRow[] = rawRows.map((raw) => {
    const createdAt = new Date(Number(raw.createdAtSec) * 1000);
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
      settlement: raw.settlementMonth !== null,
      createdAt: createdAt.toISOString(),
      month: raw.settlementMonth ?? monthOf(createdAt),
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
