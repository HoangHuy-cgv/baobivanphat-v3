import { inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { blowingMonthClose, cashVoucherLine } from "../schema.ts";

const SUPPLIER_DOCUMENT_REFS = ["purchase_order", "print_job"];

export async function resetSupplierAllocations(env: Env): Promise<number> {
  const db = drizzle(env.DB, { schema: { cashVoucherLine } });
  const rows = await db
    .select({ id: cashVoucherLine.id })
    .from(cashVoucherLine)
    .where(inArray(cashVoucherLine.referenceType, SUPPLIER_DOCUMENT_REFS))
    .all();
  if (rows.length > 0) {
    await db
      .delete(cashVoucherLine)
      .where(inArray(cashVoucherLine.referenceType, SUPPLIER_DOCUMENT_REFS))
      .run();
  }
  return rows.length;
}

export async function resetBlowingMonthCloses(env: Env): Promise<number> {
  const db = drizzle(env.DB, { schema: { blowingMonthClose } });
  const rows = await db.select({ month: blowingMonthClose.month }).from(blowingMonthClose).all();
  if (rows.length > 0) {
    await db.delete(blowingMonthClose).run();
  }
  return rows.length;
}
