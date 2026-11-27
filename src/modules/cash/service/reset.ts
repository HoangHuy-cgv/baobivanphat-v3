import type { Env } from "../../platform/public.ts";

export type CashDocumentsCleared = {
  voucherLines: number;
  vouchers: number;
  transfers: number;
  filmSales: number;
  monthCloses: number;
};

async function countRows(env: Env, table: string): Promise<number> {
  const row = await env.DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>();
  return Number(row?.total ?? 0);
}

export async function resetCashDocuments(env: Env): Promise<CashDocumentsCleared> {
  const [voucherLines, vouchers, transfers, filmSales, monthCloses] = await Promise.all([
    countRows(env, "cash_voucher_line"),
    countRows(env, "cash_voucher"),
    countRows(env, "cash_transfer"),
    countRows(env, "blowing_film_sale"),
    countRows(env, "blowing_month_close"),
  ]);
  await env.DB.batch([
    env.DB.prepare("delete from cash_voucher_line"),
    env.DB.prepare("delete from cash_voucher"),
    env.DB.prepare("delete from cash_transfer"),
    env.DB.prepare("delete from blowing_film_sale"),
    env.DB.prepare("delete from blowing_month_close"),
  ]);
  return { voucherLines, vouchers, transfers, filmSales, monthCloses };
}
