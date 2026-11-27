import type { Env } from "../../platform/public.ts";
import { printJob, printJobLine, purchaseOrder, purchaseOrderLine, receipt, receiptLine } from "../schema.ts";
import { dbFor } from "./db.ts";

export type SupplierDocumentsCleared = { purchaseOrders: number; printJobs: number };

export async function resetSupplierDocuments(env: Env): Promise<SupplierDocumentsCleared> {
  const db = dbFor(env);
  const orders = await db.select({ id: purchaseOrder.id }).from(purchaseOrder).all();
  const jobs = await db.select({ id: printJob.id }).from(printJob).all();
  await db.delete(receiptLine).run();
  await db.delete(receipt).run();
  await db.delete(purchaseOrderLine).run();
  await db.delete(printJobLine).run();
  await db.delete(purchaseOrder).run();
  await db.delete(printJob).run();
  return { purchaseOrders: orders.length, printJobs: jobs.length };
}

export async function resetStockLedgerEntries(env: Env): Promise<number> {
  const row = await env.DB.prepare("select count(*) as total from stock_ledger_entry").first<{ total: number }>();
  const total = Number(row?.total ?? 0);
  await env.DB.batch([
    env.DB.prepare("drop trigger if exists stock_ledger_entry_no_delete"),
    env.DB.prepare("delete from stock_ledger_entry"),
    env.DB.prepare(
      "create trigger if not exists stock_ledger_entry_no_delete before delete on stock_ledger_entry begin select raise(abort, 'stock_ledger_entry is append only'); end",
    ),
  ]);
  return total;
}
