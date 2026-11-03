import type { PartnerStatus, PaymentMode, SupplierKind } from "../model/partner.ts";

export const LABEL = {
  partner: "Đối tác",
  customer: "Khách hàng",
  supplier: "Nhà cung cấp",
  material: "Vật tư",
} as const;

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
  create_material: "Thêm vật tư",
  unlock_locked_account: "Mở khoá tài khoản",
  unlock_done: "Đã mở khoá",
  unlock_not_locked: "Tài khoản không bị khoá",
} as const;
