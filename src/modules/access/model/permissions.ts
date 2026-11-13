import type { Role } from "./roles.ts";

export const ACTION_MATRIX = {
  manage_settings: {
    label: "Change application settings",
    allow: ["director", "accountant"],
    scoped: [],
  },
  create_or_edit_quotation: {
    label: "Create or edit a quotation",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own customer book" }],
  },
  price_or_reject_quotation: {
    label: "Price or reject a quotation",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  decline_or_cancel_quotation: {
    label: "Decline or cancel a quotation",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own customer book" }],
  },
  convert_quotation: {
    label: "Convert a priced quotation to product and sales order",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own customer book" }],
  },
  create_or_edit_draft: {
    label: "Create or edit a draft sales order",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own customer book; tui_ngcs >= selling_price" }],
  },
  confirm_sales_order: {
    label: "Confirm a draft sales order (after Gate 1)",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own customer book" }],
  },
  create_or_edit_partner_customer_role: {
    label: "Create or edit a partner customer role",
    allow: ["director", "sales"],
    scoped: [{ role: "sales", note: "own customer book" }],
  },
  create_or_edit_partner_supplier_role_or_material: {
    label: "Create or edit a partner supplier role or a material",
    allow: ["director", "accountant"],
    scoped: [],
  },
  deactivate_partner: {
    label: "Deactivate a partner",
    allow: ["director"],
    scoped: [],
  },
  create_or_edit_product_spec_or_bom: {
    label: "Create or edit a product, spec, or BOM",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
  set_product_selling_price: {
    label: "Set a product selling price",
    allow: ["director", "accountant"],
    scoped: [],
  },
  deactivate_product: {
    label: "Deactivate a product",
    allow: ["director"],
    scoped: [],
  },
  deactivate_material: {
    label: "Deactivate a material",
    allow: ["director"],
    scoped: [],
  },
  attach_or_replace_design_file: {
    label: "Attach or replace a design file",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own customer book" }],
  },
  update_items_on_confirmed_order: {
    label: "Update items on a confirmed order",
    allow: ["director", "accountant"],
    scoped: [],
  },
  set_customer_to_postpaid: {
    label: "Set a customer to postpaid",
    allow: ["director"],
    scoped: [],
  },
  record_money_in_voucher: {
    label: "Record a money-in voucher",
    allow: ["director", "accountant"],
    scoped: [{ role: "sales", note: "draft only" }],
  },
  submit_money_in_voucher: {
    label: "Submit a money-in voucher",
    allow: ["director", "accountant"],
    scoped: [],
  },
  cancel_draft_voucher: {
    label: "Cancel a draft cash voucher",
    allow: ["director", "accountant"],
    scoped: [{ role: "sales", note: "own draft PT on own order" }],
  },
  unlink_voucher_allocation: {
    label: "Unlink or reallocate a voucher allocation",
    allow: ["director", "accountant"],
    scoped: [],
  },
   record_supplier_payment: {
    label: "Record a supplier payment",
    allow: ["director", "accountant"],
    scoped: [],
  },
  approve_payment_voucher: {
    label: "Approve a payment voucher",
    allow: ["director", "accountant"],
    scoped: [],
  },
  record_scrap_sale: {
    label: "Record a scrap sale",
    allow: ["director", "accountant"],
    scoped: [],
  },
  record_stock_adjustment: {
    label: "Record a stock adjustment",
    allow: ["director", "accountant"],
    scoped: [],
  },
  select_route: {
    label: "Select a route",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  create_order_driven_purchase_order: {
    label: "Create an order-driven purchase order",
    allow: ["director", "accountant"],
    scoped: [],
  },
  create_stock_driven_purchase_order: {
    label: "Create a stock-driven purchase order",
    allow: ["director", "accountant"],
    scoped: [],
  },
  draft_receipt: {
    label: "Draft a receipt",
    allow: ["director", "warehouse", "accountant"],
    scoped: [],
  },
  post_receipt: {
    label: "Post a receipt",
    allow: ["director", "accountant"],
    scoped: [],
  },
  draft_supplier_return: {
    label: "Draft a supplier return",
    allow: ["director", "warehouse", "accountant"],
    scoped: [],
  },
  post_supplier_return: {
    label: "Post a supplier return",
    allow: ["director", "accountant"],
    scoped: [],
  },
  dispatch_to_silk_shop: {
    label: "Dispatch to the silk shop",
    allow: ["director", "accountant"],
    scoped: [],
  },
  draft_print_return: {
    label: "Draft a print return",
    allow: ["director", "accountant"],
    scoped: [],
  },
  post_print_return: {
    label: "Post a print return",
    allow: ["director", "accountant"],
    scoped: [],
  },
  create_work_order: {
    label: "Create a work order",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  claim_card: {
    label: "Claim a card",
    allow: ["technician"],
    scoped: [],
  },
  pause_or_resume_card: {
    label: "Pause or resume a card",
    allow: ["technician"],
    scoped: [],
  },
  mark_card_priority: {
    label: "Mark a card priority",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  complete_card_held_by_someone_else: {
    label: "Complete a card held by someone else",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  report_work_step: {
    label: "Report a work step",
    allow: ["director", "workshop_manager", "technician"],
    scoped: [],
  },
  correct_step_report: {
    label: "Correct a step report",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  draft_delivery_note_with_one_photo: {
    label: "Draft a delivery note with one photo",
    allow: ["director", "accountant", "warehouse"],
    scoped: [],
  },
  confirm_delivery: {
    label: "Confirm delivery",
    allow: ["director", "accountant"],
    scoped: [],
  },
  cancel_draft_order: {
    label: "Cancel a draft sales order",
    allow: ["director", "accountant", "sales"],
    scoped: [{ role: "sales", note: "own draft DH" }],
  },
  cancel_draft_work_order: {
    label: "Cancel a draft or unstarted work order",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  cancel_confirmed_order: {
    label: "Cancel a confirmed order",
    allow: ["director"],
    scoped: [],
  },
  approve_cash_refund: {
    label: "Approve a cash refund",
    allow: ["director"],
    scoped: [],
  },
  create_cash_refund: {
    label: "Create a cash refund",
    allow: ["director", "accountant"],
    scoped: [],
  },
  record_payment_voucher: {
    label: "Record a money-out cash voucher",
    allow: ["director", "accountant"],
    scoped: [],
  },
  record_cash_transfer: {
    label: "Record a transfer between two cash accounts",
    allow: ["director", "accountant"],
    scoped: [],
  },
  see_every_draft_and_order: {
    label: "See every draft and order",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
  see_own_drafts_and_orders: {
    label: "See own drafts and orders",
    allow: ["director", "workshop_manager", "accountant", "sales"],
    scoped: [],
  },
  see_operational_order_fields: {
    label: "See operational order fields",
    allow: ["director", "workshop_manager", "accountant", "sales", "warehouse"],
    scoped: [{ role: "technician", note: "own cards" }],
  },
  see_customer_prices: {
    label: "See customer prices",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [{ role: "sales", note: "own" }],
  },
  see_supplier_prices_and_payables: {
    label: "See supplier prices and payables",
    allow: ["director", "accountant"],
    scoped: [],
  },
  see_every_draft_price: {
    label: "See every draft price",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
  see_own_draft_price_after_unit_price_is_on_line: {
    label: "See own draft price after a unit price is on the line",
    allow: ["director", "workshop_manager", "accountant", "sales"],
    scoped: [],
  },
  unlock_locked_account: {
    label: "Unlock a locked account",
    allow: ["director"],
    scoped: [],
  },
  create_employee: {
    label: "Create an employee",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
  change_employee_role: {
    label: "Change an employee role",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
  deactivate_employee: {
    label: "Deactivate an employee",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
} as const;

export type ActionCode = keyof typeof ACTION_MATRIX;

export const ACTION_CODES = Object.keys(ACTION_MATRIX) as readonly ActionCode[];

export function can(role: Role, action: ActionCode): "allow" | "deny" | "scoped" {
  const row = ACTION_MATRIX[action];
  const granted = row.allow as readonly Role[];
  if (granted.includes(role)) return "allow";
  const scoped: readonly { role: Role; note: string }[] = row.scoped;
  if (scoped.some((entry) => entry.role === role)) return "scoped";
  return "deny";
}
