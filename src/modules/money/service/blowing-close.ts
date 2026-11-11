import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { hoChiMinhMonth } from "../model/board.ts";
import {
  MoneyError,
  type AccountingUnit,
} from "../model/voucher.ts";
import { blowingMonthClose } from "../schema.ts";
import {
  forbidden,
  json,
  permissionLevel,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { blowingMonthClose } });
}

function fail(error: MoneyError): Response {
  if (error.code === "month_not_closed") return json({ error: error.code }, 404);
  return json({ error: error.code }, 400);
}

function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value.trim());
}

function parseCloseAmount(value: unknown): number {
  const amount = typeof value === "string" ? Number(value) : (value as number);
  if (!Number.isInteger(amount) || amount < 0) {
    throw new MoneyError(
      "invalid_close_amount",
      "revenue and cost must be non-negative integers",
    );
  }
  return amount;
}

export type BlowingCloseView = {
  month: string;
  revenue: number;
  cost: number;
  result: number;
  vpShare: number;
  tnShare: number;
  closedBy: string;
  closedAt: string;
};

function toView(row: typeof blowingMonthClose.$inferSelect): BlowingCloseView {
  return {
    month: row.month,
    revenue: row.revenue,
    cost: row.cost,
    result: row.result,
    vpShare: row.vpShare,
    tnShare: row.tnShare,
    closedBy: row.closedBy,
    closedAt: row.closedAt.toISOString(),
  };
}

export async function readCloseRow(
  env: Env,
  month: string,
): Promise<typeof blowingMonthClose.$inferSelect | null> {
  const row = await dbFor(env)
    .select()
    .from(blowingMonthClose)
    .where(eq(blowingMonthClose.month, month))
    .get();
  return row ?? null;
}

/** A blowing document dated in a closed month must not be written. Other units pass through. */
export async function assertBlowingMonthOpen(
  env: Env,
  unit: AccountingUnit,
  at: Date,
): Promise<void> {
  if (unit !== "blowing_machine") return;
  const closed = await readCloseRow(env, hoChiMinhMonth(at));
  if (closed) {
    throw new MoneyError("settled_month_locked", `blowing month ${closed.month} is closed`);
  }
}

/**
 * One close row per month. The odd dong of an odd result settles on the Vạn Phát half,
 * so the split rounds the signed magnitude up instead of halving toward zero.
 */
export async function closeBlowingMonth(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") !== "allow") return forbidden();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const month = raw !== null && isMonth(raw.month) ? raw.month.trim() : null;
    if (month === null || month >= hoChiMinhMonth(now)) {
      throw new MoneyError("invalid_month", `${String(raw?.month)} is not a closable month`);
    }
    const revenue = parseCloseAmount(raw?.revenue);
    const cost = parseCloseAmount(raw?.cost);

    const db = dbFor(env);
    if (await readCloseRow(env, month)) {
      throw new MoneyError("already_settled", `blowing month ${month} is already closed`);
    }
    const drafts = await env.DB.prepare(
      "select created_at from cash_voucher where unit = 'blowing_machine' and state = 'draft'",
    ).all<{ created_at: number }>();
    for (const draft of drafts.results ?? []) {
      if (hoChiMinhMonth(new Date(Number(draft.created_at) * 1000)) === month) {
        throw new MoneyError(
          "draft_voucher_exists",
          `a draft blowing voucher is still open in ${month}`,
        );
      }
    }

    const result = revenue - cost;
    const vpShare = Math.sign(result) * Math.ceil(Math.abs(result) / 2);
    const inserted = await db
      .insert(blowingMonthClose)
      .values({
        month,
        revenue,
        cost,
        result,
        vpShare,
        tnShare: result - vpShare,
        closedBy: session.employeeId,
        closedAt: now,
      })
      .onConflictDoNothing();
    if (inserted.meta.changes === 0) {
      throw new MoneyError("already_settled", `blowing month ${month} is already closed`);
    }
    const stored = await readCloseRow(env, month);
    if (!stored) throw new MoneyError("already_settled", `blowing month ${month} is already closed`);
    return json({ close: toView(stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return fail(error);
    throw error;
  }
}

export async function readBlowingClose(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") !== "allow") return forbidden();

  try {
    const month = new URL(request.url).searchParams.get("month")?.trim() ?? "";
    if (!isMonth(month)) {
      throw new MoneyError("invalid_month", `${month} is not a YYYY-MM month`);
    }
    const stored = await readCloseRow(env, month);
    if (!stored) throw new MoneyError("month_not_closed", `blowing month ${month} has no close row`);
    return json({ close: toView(stored) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return fail(error);
    throw error;
  }
}
