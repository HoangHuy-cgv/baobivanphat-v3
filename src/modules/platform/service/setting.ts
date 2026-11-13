import type { Env } from "./auth.ts";

export const DEFAULT_VAT_RATE = 8;

const READ_PERIODS =
  "select effective_from as effectiveFrom, rate from vat_rate_period order by effective_from asc";
const WRITE_PERIOD =
  "insert into vat_rate_period (effective_from, rate, updated_by, updated_at) values (?, ?, ?, ?) " +
  "on conflict (effective_from) do update set rate = excluded.rate, updated_by = excluded.updated_by, updated_at = excluded.updated_at";

export type VatPeriod = { effectiveFrom: string; rate: number };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function parseVatPeriod(body: unknown): { rate: number; effectiveFrom: string } | null {
  if (body === null || typeof body !== "object") return null;
  const candidate = body as { vatRate?: unknown; effectiveFrom?: unknown };
  if (
    typeof candidate.vatRate !== "number" ||
    !Number.isInteger(candidate.vatRate) ||
    candidate.vatRate < 0 ||
    candidate.vatRate > 100
  ) {
    return null;
  }
  if (typeof candidate.effectiveFrom !== "string" || !ISO_DATE.test(candidate.effectiveFrom)) return null;
  return { rate: candidate.vatRate, effectiveFrom: candidate.effectiveFrom };
}

export function dateOnly(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function todayInVietnam(): string {
  return dateOnly(new Date());
}

export function rateOn(periods: readonly VatPeriod[], onDate: string): number {
  let rate = DEFAULT_VAT_RATE;
  for (const period of periods) {
    if (period.effectiveFrom > onDate) break;
    rate = period.rate;
  }
  return rate;
}

export async function readVatPeriods(env: Env): Promise<VatPeriod[]> {
  const page = await env.DB.prepare(READ_PERIODS).all<VatPeriod>();
  return page.results ?? [];
}

export async function readVatRate(env: Env): Promise<number> {
  return rateOn(await readVatPeriods(env), todayInVietnam());
}

export async function writeVatPeriod(
  env: Env,
  rate: number,
  effectiveFrom: string,
  actorId: string,
): Promise<void> {
  await env.DB.prepare(WRITE_PERIOD)
    .bind(effectiveFrom, rate, actorId, Math.floor(Date.now() / 1000))
    .run();
}
