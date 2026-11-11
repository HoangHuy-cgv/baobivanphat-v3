export const VOUCHER_KINDS = ["receive", "pay"] as const;
export type VoucherKind = (typeof VOUCHER_KINDS)[number];

export const VOUCHER_CATEGORIES = [
  "customer_receipt",
  "customer_refund",
  "supplier_payment",
  "operations",
  "salary",
  "logistics",
  "scrap_sale",
  "other",
] as const;
export type VoucherCategory = (typeof VOUCHER_CATEGORIES)[number];

export const ACCOUNTS = ["cash", "sacom", "acb", "vietcom"] as const;
export type FinancialAccount = (typeof ACCOUNTS)[number];

export const ACCOUNTING_UNITS = ["van_phat", "blowing_machine"] as const;
export type AccountingUnit = (typeof ACCOUNTING_UNITS)[number];

export const VOUCHER_STATES = ["draft", "posted", "cancel"] as const;
export type VoucherState = (typeof VOUCHER_STATES)[number];

export const VOUCHER_REF_TYPES = [
  "sales_order",
  "purchase_order",
  "receipt",
  "print_job",
  "cash_voucher",
] as const;
export type VoucherRefType = (typeof VOUCHER_REF_TYPES)[number];

export type MoneyErrorCode =
  | "invalid_voucher_amount"
  | "allocation_exceeds_amount"
  | "over_refund_exceeds_credit"
  | "no_permission_refund"
  | "invalid_voucher_state"
  | "settled_month_locked"
  | "invalid_customer"
  | "order_not_found"
  | "invalid_order_state"
  | "invalid_allocation"
  | "invalid_category"
  | "invalid_partner"
  | "invalid_employee"
  | "refund_target_missing"
  | "missing_reason"
  | "invalid_counter_account"
  | "voucher_not_found";

export class MoneyError extends Error {
  readonly code: MoneyErrorCode;

  constructor(code: MoneyErrorCode, message: string) {
    super(message);
    this.name = "MoneyError";
    this.code = code;
  }
}

export type VoucherLineInput = {
  referenceType: VoucherRefType;
  referenceId: string;
  allocatedAmount: number;
};

export type VoucherLineView = VoucherLineInput & {
  id: string;
};

export type VoucherView = {
  id: string;
  code: string;
  kind: VoucherKind;
  category: VoucherCategory;
  partnerId: string | null;
  employeeId: string | null;
  account: FinancialAccount;
  unit: AccountingUnit;
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  state: VoucherState;
  note: string | null;
  createdBy: string;
  postedBy: string | null;
  postedAt: string | null;
  createdAt: string;
  lines: VoucherLineView[];
};

export type OrderVoucherSummary = {
  id: string;
  lineId: string;
  code: string;
  state: VoucherState;
  account: FinancialAccount;
  amount: number;
  allocatedAmount: number;
  createdBy: string;
  note: string | null;
  createdAt: string;
};

export type UnallocatedReceiptSummary = {
  id: string;
  code: string;
  account: FinancialAccount;
  amount: number;
  unallocatedAmount: number;
  note: string | null;
  createdAt: string;
};

export function parseVoucherAmount(value: unknown): number {
  const amount = typeof value === "string" ? Number(value) : (value as number);
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new MoneyError("invalid_voucher_amount", "voucher amount must be a positive integer");
  }
  return amount;
}

export function parseAccount(value: unknown): FinancialAccount {
  for (const account of ACCOUNTS) {
    if (value === account) return account;
  }
  throw new MoneyError("invalid_voucher_amount", `${String(value)} is not a supported account`);
}

export function parseAccountingUnit(value: unknown): AccountingUnit {
  if (value === undefined || value === null || value === "") return "van_phat";
  for (const unit of ACCOUNTING_UNITS) {
    if (value === unit) return unit;
  }
  throw new MoneyError("invalid_voucher_state", `${String(value)} is not a valid accounting unit`);
}

export function parseVoucherState(value: unknown): VoucherState {
  for (const state of VOUCHER_STATES) {
    if (value === state) return state;
  }
  throw new MoneyError("invalid_voucher_state", `${String(value)} is not a voucher state`);
}

export function computeUnallocatedAmount(
  voucherAmount: number,
  allocatedLinesSum: number,
  postedRefundLinesTargetingVoucher: number,
): number {
  return Math.max(0, voucherAmount - allocatedLinesSum - postedRefundLinesTargetingVoucher);
}

export function assertAllocationsWithinAmount(
  voucherAmount: number,
  lines: readonly Pick<VoucherLineInput, "allocatedAmount">[],
): number {
  const totalAllocated = lines.reduce((sum, line) => sum + line.allocatedAmount, 0);
  if (totalAllocated > voucherAmount) {
    throw new MoneyError(
      "allocation_exceeds_amount",
      `allocated total ${totalAllocated} exceeds voucher amount ${voucherAmount}`,
    );
  }
  return totalAllocated;
}

export function initialVoucherState(
  role: string,
  category: VoucherCategory,
): Exclude<VoucherState, "cancel"> {
  if (role === "director") return "posted";
  if (role === "accountant") return category === "customer_refund" ? "draft" : "posted";
  return "draft";
}
