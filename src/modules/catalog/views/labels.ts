import type { PaymentMode } from "../model/customer.ts";
import type { SupplierKind } from "../model/supplier.ts";

export const LABEL = {
  customer: "Khách hàng",
  customer_name: "Tên khách hàng",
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

export const TERM = {
  payment_mode: "Hình thức trả",
  salesperson_id: "Nhân viên phụ trách",
  create_customer: "create_customer",
  deactivate_customer: "deactivate_customer",
  save: "Lưu",
  supplier_name: "supplier_name",
  supplier_kind: "supplier_kind",
  create_supplier: "create_supplier",
  material_name: "Tên vật tư",
  create_material: "Thêm vật tư",
  unlock_locked_account: "Mở khoá tài khoản",
  unlock_done: "Đã mở khoá",
  unlock_not_locked: "Tài khoản không bị khoá",
} as const;
