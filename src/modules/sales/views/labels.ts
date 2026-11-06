import type {
  OrderState,
  PrintType,
  ProductGroup,
  Route,
  SalesErrorCode,
} from "../model/order.ts";

export const STATE_LABEL: Record<OrderState, string> = {
  draft: "Báo giá nháp",
  sale: "Đã chốt",
  cancel: "Đã hủy",
};

export const GROUP_LABEL: Record<ProductGroup, string> = {
  laminated_pouch: "Túi màng ghép",
  laminated_roll: "Cuộn màng ghép",
  single_film_pouch: "Túi màng đơn",
  tui_ngcs: "Túi NGCS",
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

// flow.md §1 lists each refusal and its code; the drawer shows the sentence,
// the code stays beside it in <code> for traceability.
export const SALES_ERROR_LABEL: Record<SalesErrorCode | "unknown_intent" | "no_permission", string> = {
  invalid_customer: "Khách hàng không còn hoạt động",
  invalid_quantity: "Số lượng là số nguyên lớn hơn 0",
  invalid_unit_price: "Đơn giá để trống hoặc là số nguyên lớn hơn 0",
  invalid_route: "Tuyến hàng là tự sản xuất, kết hợp hoặc thương mại",
  product_not_found: "Không tìm thấy sản phẩm",
  product_not_saleable: "Sản phẩm chưa đủ điều kiện bán",
  line_missing_price: "Dòng hàng chưa có đơn giá",
  missing_brand: "Thiếu nhãn hàng",
  mixed_route: "Các dòng hàng khác tuyến nhau",
  missing_route: "Dòng túi màng ghép thiếu tuyến hàng",
  missing_design_file: "Thiếu tệp thiết kế",
  reprint_lock_unresolved: "Đơn tái bản chưa có đơn hoàn thành để khóa",
  missing_reason: "Thiếu lý do",
  needs_cancel_amend: "Vượt tầng 1, phải hủy và lập đơn thay thế",
  live_children: "Đơn còn chứng từ liên quan",
  quantity_lock_exists: "Đã khóa số lượng",
  invalid_lock_quantity: "Số chốt không hợp lệ",
  line_locked_by_child: "Dòng hàng đã bị khóa bởi chứng từ con",
  invalid_order_type: "Kiểu in không hợp lệ",
  invalid_tool_charge: "Phí trục không hợp lệ",
  empty_order: "Đơn hàng trống",
  lock_needs_sale: "Chỉ khóa số lượng ở đơn đã chốt",
  order_not_found: "Không tìm thấy đơn hàng",
  line_not_found: "Không tìm thấy dòng hàng",
  invalid_order_state: "Trạng thái đơn không cho phép",
  unknown_intent: "Thao tác không xác định",
  no_permission: "Không có quyền",
};

export const CHILD_LABEL: Record<string, string> = {
  delivery: "Phiếu giao hàng",
  print_job_line: "Dòng in",
  work_order: "Lệnh sản xuất",
  purchase_order: "Đơn mua hàng",
  receipt: "Phiếu nhận hàng",
};
