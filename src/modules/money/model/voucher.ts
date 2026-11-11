import { CASH_ACCOUNT_ORDER, type CashAccountCode } from "../../platform/model/cash-account.ts";

export const VOUCHER_KINDS = ["receive", "pay"] as const;
export type VoucherKind = (typeof VOUCHER_KINDS)[number];

export type CategoryParty = "customer" | "supplier" | "employee" | "optional" | "none";
export type CategoryAllocation = "sales_order" | "refund" | "none";
export type ErpnextPartyType = "Customer" | "Supplier" | "Employee" | null;

export type CategorySpec = {
  code: string;
  kind: VoucherKind;
  party: CategoryParty;
  allocation: CategoryAllocation;
  manual: boolean;
  erpnextPartyType: ErpnextPartyType;
  accountingReason: string;
};

export const RECEIPT_CATEGORY_SPECS = [
  {
    code: "customer_receipt",
    kind: "receive",
    party: "customer",
    allocation: "sales_order",
    manual: true,
    erpnextPartyType: "Customer",
    accountingReason: "Thu khách",
  },
  {
    code: "scrap_sale",
    kind: "receive",
    party: "none",
    allocation: "none",
    manual: true,
    erpnextPartyType: null,
    accountingReason: "Bán phế liệu",
  },
  {
    code: "other",
    kind: "receive",
    party: "optional",
    allocation: "none",
    manual: true,
    erpnextPartyType: null,
    accountingReason: "Thu khác",
  },
] as const satisfies readonly CategorySpec[];

export const PAYMENT_CATEGORY_SPECS = [
  {
    code: "supplier_payment",
    kind: "pay",
    party: "supplier",
    allocation: "none",
    manual: true,
    erpnextPartyType: "Supplier",
    accountingReason: "Trả tiền NCC",
  },
  {
    code: "customer_refund",
    kind: "pay",
    party: "customer",
    allocation: "refund",
    manual: false,
    erpnextPartyType: "Customer",
    accountingReason: "Hoàn khách",
  },
  {
    code: "salary",
    kind: "pay",
    party: "employee",
    allocation: "none",
    manual: true,
    erpnextPartyType: "Employee",
    accountingReason: "Lương",
  },
  {
    code: "operations",
    kind: "pay",
    party: "optional",
    allocation: "none",
    manual: true,
    erpnextPartyType: null,
    accountingReason: "Vận hành",
  },
  {
    code: "logistics",
    kind: "pay",
    party: "optional",
    allocation: "none",
    manual: true,
    erpnextPartyType: null,
    accountingReason: "Vận chuyển",
  },
  {
    code: "other",
    kind: "pay",
    party: "optional",
    allocation: "none",
    manual: true,
    erpnextPartyType: null,
    accountingReason: "Chi khác",
  },
] as const satisfies readonly CategorySpec[];

export type VoucherCategory =
  | (typeof RECEIPT_CATEGORY_SPECS)[number]["code"]
  | (typeof PAYMENT_CATEGORY_SPECS)[number]["code"];

export const RECEIVE_CATEGORIES: readonly VoucherCategory[] = RECEIPT_CATEGORY_SPECS.map(
  (spec) => spec.code,
);

export const PAYMENT_CATEGORIES: readonly VoucherCategory[] = PAYMENT_CATEGORY_SPECS.map(
  (spec) => spec.code,
);

export const PAY_CATEGORY_CODES = [
  "supplier_payment",
  "salary",
  "operations",
  "logistics",
  "other",
] as const;
export type PayCategory = (typeof PAY_CATEGORY_CODES)[number];
export const PAY_CATEGORIES: readonly PayCategory[] = PAY_CATEGORY_CODES;
type ManualPayCode = Extract<
  (typeof PAYMENT_CATEGORY_SPECS)[number],
  { manual: true }
>["code"];
const PAY_COVERED: ManualPayCode extends PayCategory
  ? PayCategory extends ManualPayCode
    ? true
    : never
  : never = true;
void PAY_COVERED;

export const VOUCHER_CATEGORIES: readonly VoucherCategory[] = [
  ...new Set<VoucherCategory>([...RECEIVE_CATEGORIES, ...PAYMENT_CATEGORIES]),
];

export type ReceiveCategory = (typeof RECEIPT_CATEGORY_SPECS)[number]["code"];

export const ACCOUNTS = CASH_ACCOUNT_ORDER;
export type FinancialAccount = CashAccountCode;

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

export const MONEY_ERROR_CODES = [
  "invalid_voucher_amount",
  "allocation_exceeds_amount",
  "over_refund_exceeds_credit",
  "no_permission_refund",
  "invalid_voucher_state",
  "settled_month_locked",
  "invalid_customer",
  "order_not_found",
  "invalid_order_state",
  "invalid_allocation",
  "invalid_category",
  "invalid_partner",
  "invalid_employee",
  "refund_target_missing",
  "missing_reason",
  "invalid_counter_account",
  "voucher_not_found",
  "invalid_account",
  "invalid_unit",
  "invalid_kind",
  "voucher_not_editable",
  "invalid_page",
  "invalid_span",
  "invalid_reference",
  "invalid_month",
  "already_settled",
  "draft_voucher_exists",
  "month_not_closed",
  "invalid_close_amount",
  "payout_exceeds_share",
  "invalid_owner",
] as const;
export type MoneyErrorCode = (typeof MONEY_ERROR_CODES)[number];

export class MoneyError extends Error {
  readonly code: MoneyErrorCode;

  constructor(code: MoneyErrorCode, message: string) {
    super(message);
    this.name = "MoneyError";
    this.code = code;
  }
}

export function categorySpec(kind: VoucherKind, category: string): CategorySpec {
  const specs = kind === "receive" ? RECEIPT_CATEGORY_SPECS : PAYMENT_CATEGORY_SPECS;
  const found = specs.find((spec) => spec.code === category);
  if (!found) {
    throw new MoneyError("invalid_category", `${String(category)} is not a category for ${kind}`);
  }
  return found;
}

export function parseCategoryOf(
  kind: VoucherKind,
  raw: unknown,
  manualOnly = false,
): VoucherCategory {
  if (typeof raw !== "string") {
    throw new MoneyError("invalid_category", `${String(raw)} is not a category for ${kind}`);
  }
  const spec = categorySpec(kind, raw);
  if (manualOnly && !spec.manual) {
    throw new MoneyError("invalid_category", `${raw} is not offered by the ordinary payment form`);
  }
  return spec.code as VoucherCategory;
}

export type VoucherLineInput = {
  referenceType: VoucherRefType;
  referenceId: string;
  allocatedAmount: number;
};

export type VoucherLineView = VoucherLineInput & {
  id: string;
  referenceCode: string | null;
};

export type VoucherHistoryEntry = {
  actorId: string;
  actorName: string | null;
  field: string;
  before: string | null;
  after: string | null;
  reason: string | null;
  at: number;
};

export type VoucherView = {
  id: string;
  code: string;
  kind: VoucherKind;
  category: VoucherCategory;
  partnerId: string | null;
  partnerCode: string | null;
  partnerName: string | null;
  partnerLegalName: string | null;
  employeeId: string | null;
  employeeName: string | null;
  account: FinancialAccount;
  unit: AccountingUnit;
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
  state: VoucherState;
  note: string | null;
  createdBy: string;
  createdByName: string | null;
  postedBy: string | null;
  postedByName: string | null;
  postedAt: string | null;
  createdAt: string;
  lines: VoucherLineView[];
  history: VoucherHistoryEntry[];
};

export type VoucherDetail = VoucherView;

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
  throw new MoneyError("invalid_account", `${String(value)} is not a supported account`);
}

export function parseAccountingUnit(value: unknown): AccountingUnit {
  if (value === undefined || value === null || value === "") return "van_phat";
  for (const unit of ACCOUNTING_UNITS) {
    if (value === unit) return unit;
  }
  throw new MoneyError("invalid_unit", `${String(value)} is not a valid accounting unit`);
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
