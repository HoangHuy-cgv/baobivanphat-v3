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
  payment_mode: "payment_mode",
  salesperson_id: "salesperson_id",
  create_customer: "create_customer",
  deactivate_customer: "deactivate_customer",
  save: "save",
  supplier_name: "supplier_name",
  supplier_kind: "supplier_kind",
  create_supplier: "create_supplier",
  material_name: "material_name",
  create_material: "create_material",
  unlock_locked_account: "unlock_locked_account",
  unlock_done: "unlock_done",
  unlock_not_locked: "unlock_not_locked",
} as const;
