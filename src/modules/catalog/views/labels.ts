import type { BomUnit } from "../model/bom.ts";
import type { MaterialGroup, MaterialUnit } from "../model/material.ts";
import type { PartnerStatus, PaymentMode, SupplierKind } from "../model/partner.ts";
import type { PrintToolLocation } from "../model/print-tool.ts";
import type {
  AccessoryStep,
  Closure,
  Colour,
  Feature,
  HandleType,
  PrintType,
  ProductGroup,
  PouchStyle,
  SealType,
  SizeClass,
} from "../model/product.ts";

export const LABEL = {
  partner: "Đối tác",
  customer: "Khách hàng",
  supplier: "Nhà cung cấp",
  material: "Vật tư",
  product: "Sản phẩm",
  printTool: "Trục in",
} as const;

export const PRINT_TOOL_LOCATION_LABEL: Record<PrintToolLocation, string> = {
  vanphat: "Kho Vạn Phát",
  trang_tin: "Trang Tín",
  kien_tam: "Kiến Tâm",
  tue_nhi: "Tuệ Nhi",
  at_customer: "Khách đang giữ",
};

export const PAYMENT_LABEL: Record<PaymentMode, string> = {
  prepaid: "Trả trước",
  postpaid: "Trả sau",
};

export const SUPPLIER_KIND_LABEL: Record<SupplierKind, string> = {
  material: "NCC vật tư",
  silk: "Cơ sở in lụa",
};

export const STATUS_LABEL: Record<PartnerStatus, string> = {
  active: "Đang dùng",
  inactive: "Đã ngưng",
};

export const PRODUCT_GROUP_LABEL: Record<ProductGroup, string> = {
  laminated_pouch: "Túi màng ghép",
  laminated_roll: "Cuộn màng ghép",
  single_film_pouch: "Túi màng đơn",
  tui_ngcs: "Túi NGCS",
};

export const PRINT_TYPE_LABEL: Record<PrintType, string> = {
  no_print: "Không in",
  silk_screen: "In lụa",
  rotogravure: "In trục",
  offset: "In offset",
};

export const POUCH_STYLE_LABEL: Record<PouchStyle, string> = {
  stand_up_pouch: "Túi đáy đứng",
  three_side_seal: "Túi 3 biên",
  side_gusset: "Túi xếp hông",
  flat_bottom_pouch: "Túi 8 cạnh",
  quad_seal: "Túi 4 biên",
  pillow_bag: "Túi lưng giữa",
  t_shirt_bag: "Túi quai thỏ",
  die_cut_handle: "Túi hột xoài",
};

export const SEAL_TYPE_LABEL: Record<SealType, string> = {
  back_center: "Hàn lưng giữa",
  back_offset: "Hàn lưng lệch",
  none: "Không hàn dọc",
};

export const CLOSURE_LABEL: Record<Closure, string> = {
  open: "Miệng hở",
  zipper: "Zipper bấm",
  zipper_slider: "Zipper kéo",
  adhesive_tape: "Dán keo",
  spout: "Vòi",
};

export const FEATURE_LABEL: Record<Feature, string> = {
  tear_notch: "Rãnh xé",
  hang_hole: "Lỗ treo",
  fold_over_header: "Ép đầu gập",
  tag: "Tem",
};

export const HANDLE_TYPE_LABEL: Record<HandleType, string> = {
  none: "Không",
  fit_handle: "Dập quai",
};

export const SIZE_CLASS_LABEL: Record<SizeClass, string> = {
  large: "Lớn",
  medium: "Vừa",
  small: "Nhỏ",
};

export const COLOUR_LABEL: Record<Colour, string> = {
  red: "Đỏ",
  black: "Đen",
  yellow: "Vàng",
  pink: "Hồng",
  purple: "Tím",
  blue: "Xanh Dương",
  white: "Trắng",
  silver: "Bạc",
};

export const BOM_UNIT_LABEL: Record<BomUnit, string> = {
  kg: "kg",
  meter: "m",
  piece: "cái",
};

export const MATERIAL_GROUP_LABEL: Record<MaterialGroup, string> = {
  film: "Màng",
  chemical: "Keo và hóa chất",
  accessory: "Phụ kiện",
  packaging: "Bao bì đóng gói",
  scrap: "Phế liệu",
  waste: "Hao hụt",
};

export const MATERIAL_UNIT_LABEL: Record<MaterialUnit, string> = {
  meter: "m",
  kg: "kg",
  piece: "cái",
  roll: "cuộn",
};

export const ACCESSORY_STEP_LABEL: Record<AccessoryStep, string> = {
  fit_spout: "Đóng vòi",
  fit_handle: "Dập quai",
  fit_tag: "Dán tem",
};

export const TERM = {
  partner_name: "Tên đối tác",
  tax_code: "Mã số thuế",
  create_partner: "Thêm đối tác",
  partner_role: "Vai trò",
  partner_kind: "Loại NCC",
  deactivate_partner: "Ngưng dùng",
  payment_mode: "Hình thức trả",
  salesperson_id: "Nhân viên phụ trách",
  save: "Lưu",
  material_name: "Tên vật tư",
  material_group: "Nhóm",
  material_spec: "Quy cách",
  material_unit: "Đơn vị",
  create_material: "Thêm vật tư",
  product_name: "Tên sản phẩm",
  create_product: "Thêm sản phẩm",
  product_group: "Nhóm sản phẩm",
  print_type: "Kiểu in",
  pouch_style: "Kiểu túi",
  seal_type: "Hàn dọc",
  closure: "Miệng",
  features: "Tính năng",
  handle_type: "Quai",
  cut_pitch: "Bước cắt (mm)",
  web_width: "Khổ nguyên liệu (mm)",
  finished_width: "Khổ thành phẩm (mm)",
  length: "Chiều dài (mm)",
  width: "Chiều rộng (mm)",
  thickness: "Độ dày (µm)",
  bottom_gusset: "Đáy (mm)",
  side_gusset: "Hông (mm)",
  size_class: "Cỡ",
  colour: "Màu",
  selling_price: "Giá bán",
  lanes: "Số làn",
  accessory_steps: "Phụ kiện",
  bom: "Định mức vật tư",
  bom_version: "Phiên bản",
  bom_saved_at: "Lưu lúc",
  bom_quantity: "Số lượng",
  bom_unit: "Đơn vị",
  bom_empty: "Chưa có định mức",
  bom_add_line: "Thêm dòng",
  bom_remove_line: "Xoá dòng",
  bom_save_version: "Lưu phiên bản mới",
  price_refused: "Giá bán bị từ chối; chỉ Giám đốc hoặc Kế toán được đặt giá.",
  print_tool_code: "Mã trục",
  print_tool_location: "Vị trí",
  create_print_tool: "Thêm trục in",
} as const;
