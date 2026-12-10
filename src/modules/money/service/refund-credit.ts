import {
  computeUnallocatedAmount,
  listVoucherLines,
  MoneyError,
  pendingRefundsAgainst,
  postedRefundsAgainst,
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
    const postedRefunds = await postedRefundsAgainst(
      env,
      referenceType,
      referenceId,
    );
    const postedRefundsExcludingSelf = await postedRefundsAgainst(
      env,
      referenceType,
      referenceId,
      excludeVoucherId,
    );
    const pendingRefundsExcludingSelf = await pendingRefundsAgainst(
      env,
      referenceType,
      referenceId,
      excludeVoucherId,
    );
    const grossRefundDue = order.refundDue + postedRefunds;
    return Math.max(
      0,
      grossRefundDue - postedRefundsExcludingSelf - pendingRefundsExcludingSelf,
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
