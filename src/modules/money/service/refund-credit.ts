import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { loadOrderView } from "../../sales/public.ts";
import { MoneyError, type VoucherLineInput } from "../model/voucher.ts";
import { cashVoucher, cashVoucherLine } from "../schema.ts";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { cashVoucher, cashVoucherLine } });
}

export async function refundedAgainst(
  env: Env,
  referenceType: VoucherLineInput["referenceType"],
  referenceId: string,
): Promise<number> {
  const row = await env.DB.prepare(
    "select coalesce(sum(cvl.allocated_amount), 0) as total " +
      "from cash_voucher_line cvl join cash_voucher cv on cv.id = cvl.cash_voucher_id " +
      "where cv.kind = 'pay' and cv.category = 'customer_refund' and cv.state = 'posted' " +
      "and cvl.reference_type = ? and cvl.reference_id = ?",
  )
    .bind(referenceType, referenceId)
    .first<{ total: number }>();
  return Number(row?.total ?? 0);
}

export async function refundCreditFor(
  env: Env,
  partnerId: string,
  referenceType: VoucherLineInput["referenceType"],
  referenceId: string,
): Promise<number> {
  if (referenceType === "sales_order") {
    const order = await loadOrderView(env, referenceId);
    if (!order) throw new MoneyError("order_not_found", `${referenceId} names no sales order`);
    if (order.customer.id !== partnerId) {
      throw new MoneyError("invalid_allocation", `${order.code} does not belong to this customer`);
    }
    return Math.max(0, order.refundDue - (await refundedAgainst(env, referenceType, referenceId)));
  }
  if (referenceType === "cash_voucher") {
    const db = dbFor(env);
    const receipt = await db.select().from(cashVoucher).where(eq(cashVoucher.id, referenceId)).get();
    if (!receipt) throw new MoneyError("voucher_not_found", `${referenceId} names no voucher`);
    if (receipt.kind !== "receive" || receipt.partnerId !== partnerId) {
      throw new MoneyError("invalid_allocation", `${receipt.code} is not a receipt of this customer`);
    }
    const lines = await db
      .select()
      .from(cashVoucherLine)
      .where(eq(cashVoucherLine.cashVoucherId, receipt.id))
      .all();
    const allocated = lines.reduce((sum, line) => sum + line.allocatedAmount, 0);
    return Math.max(
      0,
      receipt.amount - allocated - (await refundedAgainst(env, referenceType, referenceId)),
    );
  }
  throw new MoneyError("invalid_reference", `${referenceType} cannot be refunded`);
}
