import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { hoChiMinhMonth } from "../model/board.ts";
import { MoneyError, type AccountingUnit } from "../model/voucher.ts";
import { blowingMonthClose } from "../schema.ts";

export type BlowingCloseRow = typeof blowingMonthClose.$inferSelect;

export type BlowingVoucherRaw = {
  id: string;
  code: string;
  kind: string;
  category: string;
  account: string;
  amount: number;
  note: string | null;
  state: string;
  settlementMonth: string | null;
  createdAtSec: number;
};

type BlowingSettlementRaw = {
  kind: string;
  partnerId: string | null;
  amount: number;
};

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { blowingMonthClose } });
}

export async function readCloseRow(
  env: Env,
  month: string,
): Promise<BlowingCloseRow | null> {
  const row = await dbFor(env)
    .select()
    .from(blowingMonthClose)
    .where(eq(blowingMonthClose.month, month))
    .get();
  return row ?? null;
}

export async function assertBlowingMonthOpen(
  env: Env,
  unit: AccountingUnit,
  at: Date,
): Promise<void> {
  if (unit !== "blowing_machine") return;
  const closed = await readCloseRow(env, hoChiMinhMonth(at));
  if (closed) {
    throw new MoneyError(
      "settled_month_locked",
      `blowing month ${closed.month} is closed`,
    );
  }
}

export async function createBlowingCloseRecord(
  env: Env,
  input: {
    month: string;
    revenue: number;
    cost: number;
    result: number;
    vpShare: number;
    tnShare: number;
    closedBy: string;
  },
  now: Date = new Date(),
): Promise<BlowingCloseRow> {
  const inserted = await dbFor(env)
    .insert(blowingMonthClose)
    .values({ ...input, closedAt: now })
    .onConflictDoNothing();
  if (inserted.meta.changes === 0) {
    throw new MoneyError(
      "already_settled",
      `blowing month ${input.month} is already closed`,
    );
  }
  const stored = await readCloseRow(env, input.month);
  if (!stored)
    throw new MoneyError(
      "already_settled",
      `blowing month ${input.month} is already closed`,
    );
  return stored;
}

export async function listPostedBlowingRows(
  env: Env,
): Promise<BlowingVoucherRaw[]> {
  const result = await env.DB.prepare(
    "select id, code, kind, category, account, amount, note, state, settlement_month as settlementMonth, " +
      "created_at as createdAtSec from cash_voucher where unit = 'blowing_machine' and state = 'posted' " +
      "order by created_at desc",
  ).all<BlowingVoucherRaw>();
  return result.results ?? [];
}

export async function listLedgerBlowingRows(
  env: Env,
): Promise<BlowingVoucherRaw[]> {
  const result = await env.DB.prepare(
    "select id, code, kind, category, account, amount, note, state, settlement_month as settlementMonth, " +
      "created_at as createdAtSec from cash_voucher where unit = 'blowing_machine' and state in ('posted', 'unapproved') " +
      "order by created_at desc",
  ).all<BlowingVoucherRaw>();
  return result.results ?? [];
}

export async function listPostedBlowingSettlementRows(
  env: Env,
  month: string,
): Promise<BlowingSettlementRaw[]> {
  const result = await env.DB.prepare(
    "select kind, partner_id as partnerId, amount from cash_voucher " +
      "where unit = 'blowing_machine' and settlement_month = ? and state = 'posted'",
  )
    .bind(month)
    .all<BlowingSettlementRaw>();
  return result.results ?? [];
}

export async function listDraftBlowingCreatedAts(env: Env): Promise<Date[]> {
  const drafts = await env.DB.prepare(
    "select created_at from cash_voucher where unit = 'blowing_machine' and state in ('draft', 'unapproved')",
  ).all<{ created_at: number }>();
  return (drafts.results ?? []).map(
    (row) => new Date(Number(row.created_at) * 1000),
  );
}
