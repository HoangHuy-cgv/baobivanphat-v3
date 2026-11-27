import type { Env } from "../../platform/public.ts";

export type InventoryDocumentsCleared = {
  adjustments: number;
  outputs: number;
  minStocks: number;
};

async function countRows(env: Env, table: string): Promise<number> {
  const row = await env.DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>();
  return Number(row?.total ?? 0);
}

export async function resetInventoryDocuments(env: Env): Promise<InventoryDocumentsCleared> {
  const [adjustments, outputs, minStocks] = await Promise.all([
    countRows(env, "stock_adjustment"),
    countRows(env, "blowing_output"),
    countRows(env, "stock_min_stock"),
  ]);
  await env.DB.batch([
    env.DB.prepare("drop trigger if exists blowing_output_no_delete"),
    env.DB.prepare("delete from blowing_output"),
    env.DB.prepare("delete from stock_adjustment"),
    env.DB.prepare("delete from stock_min_stock"),
    env.DB.prepare(
      "create trigger if not exists blowing_output_no_delete before delete on blowing_output begin select raise(abort, 'blowing_output is append only'); end",
    ),
  ]);
  return { adjustments, outputs, minStocks };
}
