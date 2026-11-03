import type { PaymentMode } from "../model/customer.ts";

export const LABEL = {
  customer: "Khách hàng",
  customer_name: "Tên khách hàng",
} as const;

export const PAYMENT_LABEL: Record<PaymentMode, string> = {
  prepaid: "Khách trả trước",
  postpaid: "Khách trả sau",
};

export const TERM = {
  payment_mode: "payment_mode",
  salesperson_id: "salesperson_id",
  create_customer: "create_customer",
  deactivate_customer: "deactivate_customer",
  save: "save",
} as const;
