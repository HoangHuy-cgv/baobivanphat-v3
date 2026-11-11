import type {
  OrderState,
  PrintType,
  ProductGroup,
  Route,
  SalesErrorCode,
} from "../model/order.ts";
import type { QuotationErrorCode, QuotationState } from "../model/quotation.ts";
import type { CashAccountCode } from "../../platform/model/cash-account.ts";

export const STATE_LABEL: Record<OrderState, string> = {
  draft: "Nháp",
  sale: "Đã chốt",
  cancel: "Đã hủy",
};

export const QUOTATION_STATE_LABEL: Record<QuotationState, string> = {
  pending_price: "Chờ tính giá",
  priced: "Đã có giá",
  converted: "Đã chuyển đơn",
  rejected: "Từ chối",
  expired: "Hết hạn",
  cancel: "Đã hủy",
};

export const GROUP_LABEL: Record<ProductGroup, string> = {
  laminated_pouch: "Túi màng ghép",
  laminated_roll: "Cuộn màng ghép",
  single_film_pouch: "Túi màng đơn",
  tui_ngcs: "Túi NGCS",
};

export const GROUP_UNIT: Record<ProductGroup, string> = {
  laminated_pouch: "túi",
  laminated_roll: "m",
  single_film_pouch: "kg",
  tui_ngcs: "túi",
};

export const ROUTE_LABEL: Record<Route, string> = {
  in_house: "Tự sản xuất",
  combine: "Kết hợp",
  trading: "Thương mại",
};

export const PRINT_TYPE_LABEL: Record<PrintType, string> = {
  no_print: "Không in",
  silk_screen: "In lụa",
  rotogravure: "In trục",
  offset: "In offset",
};

export const PAYMENT_LABEL: Record<"prepaid" | "postpaid", string> = {
  prepaid: "Trả trước",
  postpaid: "Trả sau",
};

export const ACCOUNT_LABEL = {
  sacom: "Sacombank",
  acb: "ACB",
  vietcom: "Vietcombank",
  cash: "Tiền mặt",
} as const satisfies Record<CashAccountCode, string>;

export const ORDER_TYPE_LABEL = {
  reprint: "Tái bản",
  reprint_edit: "Chỉnh sửa",
  new_print: "In mới",
} as const;

// glossary.md §25 exact refusal copy
export const SALES_ERROR_LABEL: Record<
  SalesErrorCode | QuotationErrorCode | "unknown_intent" | "no_permission" | "allocation_exceeds_amount" | "invalid_voucher_amount" | "missing_reason",
  string
> = {
  quotation_not_found: "Không tìm thấy phiếu xin giá",
  invalid_quotation_state: "Trạng thái phiếu xin giá không cho phép thao tác",
  quotation_not_convertible: "Phiếu xin giá chưa có giá, đã hết hạn hoặc đã chuyển đơn",
  invalid_moq: "Số lượng tối thiểu (MOQ) không hợp lệ",
  below_moq: "Số lượng đặt nhỏ hơn số lượng tối thiểu (MOQ) đã có giá",
  duplicate_name: "Tên đã tồn tại trong hệ thống",
  invalid_color_count: "Số màu trục in phải là số nguyên lớn hơn 0",
  invalid_spec: "Thông số quy cách sản phẩm không hợp lệ",
  invalid_customer: "Khách hàng không hợp lệ hoặc đã ngừng hoạt động",
  invalid_customer_product: "Sản phẩm thiết kế riêng thuộc về khách hàng khác",
  invalid_quantity: "Số lượng phải lớn hơn 0 (túi phải là số nguyên)",
  invalid_unit_price: "Đơn giá phải là số nguyên lớn hơn 0 và không thấp hơn giá niêm yết (với Túi NGCS của Kinh doanh)",
  invalid_route: "Tuyến hàng phải là Tự sản xuất, Kết hợp hoặc Thương mại",
  product_not_found: "Không tìm thấy sản phẩm",
  product_not_saleable: "Sản phẩm sản xuất chưa có định mức BOM",
  line_missing_price: "Dòng hàng chưa có đơn giá",
  missing_brand: "Thiếu thông tin thương hiệu in ấn",
  mixed_product_group: "Một đơn hàng hoặc phiếu xin giá chỉ gồm sản phẩm cùng nhóm",
  mixed_print_type: "Một đơn hàng hoặc phiếu xin giá chỉ dùng duy nhất một kiểu in",
  mixed_spec: "Hàng đặt riêng trong cùng phiếu phải cùng một quy cách (chỉ khác mẫu in)",
  mixed_route: "Các dòng hàng khác tuyến nhau",
  missing_route: "Thiếu tuyến gia công cho túi ghép",
  missing_design_file: "Đơn hàng có in cần có file thiết kế",
  missing_reason: "Vui lòng nhập lý do thực hiện",
  amount_below_paid: "Tổng cần thanh toán không được thấp hơn số tiền đã thu",
  print_tool_unpaid: "Bắt buộc thanh toán 100% tiền trục in trước khi làm trục",
  gate1_prepaid_unpaid: "Khách trả trước chưa thanh toán đủ tiền cọc Gate 1",
  live_children: "Cần hủy các chứng từ con đang hoạt động trước khi hủy đơn",
  line_locked_by_child: "Dòng đơn hàng đã phát sinh lệnh SX, PO, gửi in hoặc giao hàng",
  invalid_order_type: "Loại đơn không hợp lệ cho kiểu in hiện tại",
  invalid_tool_charge: "Phí trục hoặc khuôn in không hợp lệ cho loại đơn này",
  empty_order: "Đơn hàng hoặc phiếu xin giá phải có ít nhất 1 dòng sản phẩm",
  order_not_found: "Không tìm thấy đơn hàng",
  line_not_found: "Không tìm thấy dòng hàng",
  invalid_order_state: "Trạng thái đơn không cho phép",
  allocation_exceeds_amount: "Tổng tiền phân bổ vượt quá số tiền của phiếu",
  invalid_voucher_amount: "Số tiền chứng từ phải lớn hơn 0",
  unknown_intent: "Thao tác không xác định",
  no_permission: "Bạn không có quyền thực hiện hành động này",
};

export const CHILD_LABEL: Record<string, string> = {
  delivery: "Phiếu giao hàng",
  print_job_line: "Dòng in",
  work_order: "Lệnh sản xuất",
  purchase_order: "Đơn mua hàng",
  receipt: "Phiếu nhận hàng",
};
