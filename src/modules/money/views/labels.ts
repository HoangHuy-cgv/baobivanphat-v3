import type { BlowingLine, LedgerRow, ReceivablePartner, TimeSpan } from "../model/board.ts";
import type {
  MoneyErrorCode,
  PayCategory,
  ReceiveCategory,
  VoucherCategory,
  VoucherKind,
  VoucherState,
} from "../model/voucher.ts";
import {
  ACCOUNTS,
  ACCOUNTING_UNITS,
  type AccountingUnit,
  type FinancialAccount,
} from "../model/voucher.ts";

export const MONEY_TABS = [
  { id: "receivable", label: "Phải thu", testId: "money-tab-receivable" },
  { id: "receive", label: "Phiếu thu", testId: "money-tab-receive" },
  { id: "pay", label: "Phiếu chi", testId: "money-tab-pay" },
  { id: "blowing", label: "Máy thổi", testId: "money-tab-blowing" },
] as const;

export const TIME_SPAN_LABEL = {
  today: "Hôm nay",
  week: "7 ngày",
  month: "Tháng này",
  all: "Tất cả",
} as const satisfies Record<TimeSpan, string>;

const STATE_LABEL = {
  draft: "Nháp",
  posted: "Đã ghi sổ",
  cancel: "Đã hủy",
} as const satisfies Record<VoucherState, string>;

const RECEIPT_CATEGORY_LABEL = {
  customer_receipt: "Thu khách",
  scrap_sale: "Bán phế liệu",
  other: "Thu khác",
} as const satisfies Record<ReceiveCategory, string>;

const PAYMENT_CATEGORY_LABEL = {
  supplier_payment: "Trả tiền NCC",
  customer_refund: "Hoàn khách",
  salary: "Lương",
  operations: "Vận hành",
  logistics: "Vận chuyển",
  other: "Chi khác",
} as const satisfies Record<PayCategory | "customer_refund", string>;

const ACCOUNT_LABEL = {
  sacom: "Sacombank",
  acb: "ACB",
  vietcom: "Vietcombank",
  cash: "Tiền mặt",
} as const satisfies Record<FinancialAccount, string>;

const UNIT_LABEL = {
  van_phat: "Vạn Phát",
  blowing_machine: "Máy thổi",
} as const satisfies Record<AccountingUnit, string>;

const ROLE_LABEL = {
  customer: "Khách hàng",
  supplier: "Nhà cung cấp",
  both: "Khách hàng / Nhà cung cấp",
} as const satisfies Record<ReceivablePartner["role"], string>;

const ORDER_STATE_LABEL: Record<string, string> = {
  draft: "Chờ cọc",
  sale: "Đã chốt",
  cancel: "Đã hủy",
};

type UiErrorCode = MoneyErrorCode | "no_permission" | "unauthorized";

const ERROR_LABEL: Record<UiErrorCode, string> = {
  invalid_voucher_amount: "Số tiền chứng từ phải lớn hơn 0",
  allocation_exceeds_amount: "Tổng tiền phân bổ vượt quá số tiền của phiếu",
  over_refund_exceeds_credit: "Số tiền hoàn vượt quá số thu dư hoặc chưa phân bổ",
  no_permission_refund: "Chỉ Giám đốc mới được duyệt phiếu chi hoàn cọc",
  invalid_voucher_state: "Trạng thái phiếu không cho phép thao tác này",
  settled_month_locked: "Kỳ Máy thổi đã kết sổ, không thể thêm/sửa/hủy chứng từ hoặc kết chuyển lại",
  invalid_customer: "Khách hàng không hợp lệ hoặc đã ngừng hoạt động",
  missing_reason: "Vui lòng nhập lý do thực hiện",
  order_not_found: "Không tìm thấy đơn hàng",
  invalid_order_state: "Đơn hàng không cho phép thao tác này",
  invalid_allocation: "Phân bổ không hợp lệ",
  invalid_category: "Phân loại phiếu không hợp lệ cho loại phiếu này",
  invalid_partner: "Đối tác không hợp lệ",
  invalid_employee: "Nhân viên không hợp lệ",
  refund_target_missing: "Vui lòng chọn đơn hàng hoặc phiếu thu cần hoàn",
  invalid_counter_account: "Tài khoản nhận phải khác tài khoản xuất",
  voucher_not_found: "Không tìm thấy phiếu",
  invalid_account: "Tài khoản không hợp lệ",
  invalid_unit: "Đơn vị không hợp lệ",
  invalid_kind: "Loại phiếu không hợp lệ",
  voucher_not_editable: "Chỉ sửa được phiếu nháp",
  invalid_page: "Số trang hoặc số dòng không hợp lệ",
  invalid_span: "Khoảng thời gian không hợp lệ",
  invalid_reference: "Chứng từ tham chiếu không hợp lệ",
  invalid_month: "Tháng kết sổ không hợp lệ hoặc không trước tháng hiện tại",
  already_settled: "Tháng này đã kết sổ",
  draft_voucher_exists: "Còn phiếu nháp Máy thổi trong tháng, hãy xử lý trước khi kết sổ",
  month_not_closed: "Tháng này chưa kết sổ",
  invalid_close_amount: "Doanh thu và chi phí phải là số nguyên không âm",
  payout_exceeds_share: "Số tiền vượt quá phần còn lại của chủ sở hữu",
  invalid_owner: "Chủ sở hữu không hợp lệ",
  no_permission: "Bạn không có quyền thực hiện hành động này",
  unauthorized: "Phiên đăng nhập đã hết hạn",
};

const UNKNOWN_ERROR = "Đã xảy ra lỗi. Vui lòng thử lại.";

const DONG = new Intl.NumberFormat("vi-VN");
const MONEY_DAY = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export type GridField = { label: string; value: string };

export function moneyErrorLabel(code: MoneyErrorCode | string): string {
  if (Object.hasOwn(ERROR_LABEL, code)) return ERROR_LABEL[code as UiErrorCode];
  return UNKNOWN_ERROR;
}

export function formatDong(amount: number): string {
  return `${DONG.format(amount)} đ`;
}

export function formatMoneyDate(iso: string): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return iso;
  return MONEY_DAY.format(at);
}

export function stateLabel(state: VoucherState): "Nháp" | "Đã ghi sổ" | "Đã hủy" {
  return STATE_LABEL[state];
}

export function categoryLabel(category: VoucherCategory, kind?: VoucherKind): string {
  if (kind === "receive") return RECEIPT_CATEGORY_LABEL[category as ReceiveCategory] ?? category;
  if (kind === "pay") return PAYMENT_CATEGORY_LABEL[category as PayCategory | "customer_refund"] ?? category;
  if (category === "other") return "Khác";
  return (
    RECEIPT_CATEGORY_LABEL[category as ReceiveCategory] ??
    PAYMENT_CATEGORY_LABEL[category as PayCategory | "customer_refund"] ??
    category
  );
}

export function accountLabel(account: FinancialAccount): string {
  return ACCOUNT_LABEL[account];
}

export function unitLabel(unit: AccountingUnit): string {
  return UNIT_LABEL[unit];
}

export function roleLabel(role: ReceivablePartner["role"]): string {
  return ROLE_LABEL[role];
}

export function orderStateLabel(state: string): string {
  return ORDER_STATE_LABEL[state] ?? state;
}

export function kindLabel(kind: LedgerRow["kind"]): "Phiếu thu" | "Phiếu chi" {
  return kind === "receive" ? "Phiếu thu" : "Phiếu chi";
}

export function ledgerSubject(row: LedgerRow): string {
  if (row.category === "salary") return row.employeeName ?? row.note ?? "";
  if (row.partnerName !== null && row.partnerName !== "") return row.partnerName;
  return row.note ?? "";
}

export function ledgerGrid(row: LedgerRow): readonly GridField[] {
  return [
    { label: "Loại phiếu", value: kindLabel(row.kind) },
    { label: "Phân loại", value: categoryLabel(row.category) },
    { label: "Đơn vị", value: unitLabel(row.unit) },
    { label: "Tài khoản", value: accountLabel(row.account) },
    { label: "Số tiền", value: formatDong(row.amount) },
    { label: "Còn chưa phân bổ", value: formatDong(row.unallocatedAmount) },
  ];
}

export function blowingGrid(row: BlowingLine): readonly GridField[] {
  return [
    { label: "Loại phiếu", value: kindLabel(row.kind) },
    { label: "Phân loại", value: categoryLabel(row.category) },
    { label: "Đơn vị", value: unitLabel(row.unit) },
    { label: "Tài khoản", value: accountLabel(row.account) },
    { label: "Số tiền", value: formatDong(row.amount) },
  ];
}

export const ACCOUNT_CHOICES = ACCOUNTS;

export const UNIT_CHOICES = ACCOUNTING_UNITS;

export const LEDGER_FILTERS = [
  { id: "all", label: "Tất cả" },
  { id: "draft", label: "Nháp" },
  { id: "posted", label: "Đã ghi sổ" },
  { id: "cancel", label: "Đã hủy" },
] as const;
