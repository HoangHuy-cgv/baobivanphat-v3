import {
  computeUnallocatedAmount,
  listVoucherLines,
  MoneyError,
  postedRefundedAgainst,
  readVoucherRow,
  refundedAgainst,
  type VoucherLineInput,
} from "../../cash/public.ts";
import type { Env } from "../../platform/public.ts";
import { loadOrderView } from "../../sales/public.ts";

export async function refundCreditFor(
  env: Env,
  partnerId: string,
  referenceType: VoucherLineInput["referenceType"],
  referenceId: string,
  excludeVoucherId = "",
): Promise<number> {
  if (referenceType === "sales_order") {
    const order = await loadOrderView(env, referenceId);
    if (!order)
      throw new MoneyError(
        "order_not_found",
        `${referenceId} names no sales order`,
      );
    if (order.customer.id !== partnerId) {
      throw new MoneyError(
        "invalid_allocation",
        `${order.code} does not belong to this customer`,
      );
    }
    const postedRefunds = await postedRefundedAgainst(
      env,
      referenceType,
      referenceId,
    );
    const grossRefundDue =
      order.state === "sale"
        ? Math.max(0, order.orderPaid + postedRefunds - order.amountToCollect)
        : 0;
    return Math.max(
      0,
      grossRefundDue -
        (await refundedAgainst(
          env,
          referenceType,
          referenceId,
          excludeVoucherId,
        )),
    );
  }
  if (referenceType === "cash_voucher") {
    const receipt = await readVoucherRow(env, referenceId);
    if (!receipt)
      throw new MoneyError(
        "voucher_not_found",
        `${referenceId} names no voucher`,
      );
    if (
      receipt.kind !== "receive" ||
      receipt.category !== "customer_receipt" ||
      receipt.partnerId !== partnerId
    ) {
      throw new MoneyError(
        "invalid_allocation",
        `${receipt.code} is not a receipt of this customer`,
      );
    }
    const lines = await listVoucherLines(env, receipt.id);
    const allocated = lines.reduce(
      (sum, line) => sum + line.allocatedAmount,
      0,
    );
    return computeUnallocatedAmount(
      receipt.amount,
      allocated,
      await refundedAgainst(env, referenceType, referenceId, excludeVoucherId),
    );
  }
  throw new MoneyError(
    "invalid_reference",
    `${referenceType} cannot be refunded`,
  );
}
