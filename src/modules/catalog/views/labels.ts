import type { PaymentMode } from "../model/customer.ts";
import type { SupplierKind, SupplierTerm } from "../model/supplier.ts";

export const LABEL = {
  customer: "Khách hàng",
  customer_name: "Tên khách hàng",
  supplier: "Nhà cung cấp",
  material: "Vật tư",
} as const;

export const PAYMENT_LABEL: Record<PaymentMode, string> = {
  prepaid: "Khách trả trước",
  postpaid: "Khách trả sau",
};

export const SUPPLIER_KIND_LABEL: Record<SupplierKind, string> = {
  material: "NCC vật tư",
  silk: "Cơ sở in lụa",
};

export const SUPPLIER_TERM_LABEL: Record<SupplierTerm, string> = {
  immediate: "Thanh toán ngay",
  credit: "Công nợ NCC",
};

export const TERM = {
  payment_mode: "payment_mode",
  salesperson_id: "salesperson_id",
  create_customer: "create_customer",
  deactivate_customer: "deactivate_customer",
  save: "save",
  supplier_name: "supplier_name",
  supplier_kind: "supplier_kind",
  supplier_term: "supplier_term",
  create_supplier: "create_supplier",
  material_name: "material_name",
  create_material: "create_material",
} as const;
