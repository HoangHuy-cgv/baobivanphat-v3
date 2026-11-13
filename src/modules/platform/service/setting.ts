import type { Env } from "./auth.ts";

export const DEFAULT_VAT_RATE = 8;

const READ_VAT_RATE = "select value from app_setting where key = 'vat_rate'";
const WRITE_VAT_RATE =
  "insert into app_setting (key, value, updated_at, updated_by) values ('vat_rate', ?, ?, ?) " +
  "on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by";

export function parseVatRate(body: unknown): number | null {
  if (body === null || typeof body !== "object" || !("vatRate" in body)) return null;
  const value = (body as { vatRate: unknown }).vatRate;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 100) return null;
  return value;
}

export async function readVatRate(env: Env): Promise<number> {
  const row = await env.DB.prepare(READ_VAT_RATE).first<{ value: string }>();
  const rate = row === null ? Number.NaN : Number(row.value);
  return Number.isInteger(rate) && rate >= 0 && rate <= 100 ? rate : DEFAULT_VAT_RATE;
}

export async function writeVatRate(env: Env, rate: number, actorId: string): Promise<void> {
  await env.DB.prepare(WRITE_VAT_RATE).bind(String(rate), Math.floor(Date.now() / 1000), actorId).run();
}
