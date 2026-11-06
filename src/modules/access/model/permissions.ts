import { ROLE_RANK, type Role } from "./roles.ts";

export const ACTION_MATRIX = {
  create_or_edit_draft: {
    label: "Create or edit a draft",
    allow: ["director", "workshop_manager", "accountant", "sales"],
    scoped: [],
  },
  create_or_edit_partner_customer_role: {
    label: "Create or edit a partner customer role",
    allow: ["director", "sales"],
    scoped: [],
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
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  set_product_selling_price: {
    label: "Set a product selling price",
    allow: ["director", "accountant"],
    scoped: [],
  },
  attach_or_replace_design_file: {
    label: "Attach or replace a design file",
    allow: ["director", "workshop_manager", "accountant", "sales", "warehouse", "technician"],
    scoped: [],
  },
  enter_or_approve_draft_price: {
    label: "Enter or approve a draft price",
    allow: ["director", "workshop_manager", "accountant"],
    scoped: [],
  },
  update_items_on_confirmed_order: {
    label: "Update items on a confirmed order",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  cancel_and_amend_confirmed_order: {
    label: "Cancel and amend a confirmed order",
    allow: ["director", "workshop_manager"],
    scoped: [],
  },
  set_customer_to_postpaid: {
    label: "Set a customer to postpaid",
    allow: ["director"],
    scoped: [],
  },
  let_prepaid_order_proceed_below_required_deposit: {
    label: "Let a prepaid order proceed below the required deposit",
    allow: ["accountant"],
    scoped: [],
  },
  record_money_in_voucher: {
    label: "Record a money-in voucher",
    allow: ["accountant"],
    scoped: [{ role: "sales", note: "draft only" }],
  },
  submit_money_in_voucher: {
    label: "Submit a money-in voucher",
    allow: ["accountant"],
    scoped: [],
  },
  allocate_wallet_money_to_order: {
    label: "Allocate wallet money to an order",
    allow: ["accountant"],
    scoped: [],
  },
  record_supplier_payment: {
    label: "Record a supplier payment",
    allow: ["accountant"],
    scoped: [],
  },
  approve_payment_voucher: {
    label: "Approve a payment voucher",
    allow: ["director", "accountant"],
    scoped: [],
    except: ["workshop_manager"],
  },
  record_scrap_sale: {
    label: "Record a scrap sale",
    allow: ["accountant"],
    scoped: [],
  },
  record_stock_adjustment: {
    label: "Record a stock adjustment",
    allow: ["accountant"],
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
    allow: ["warehouse", "accountant"],
    scoped: [],
  },
  post_receipt: {
    label: "Post a receipt",
    allow: ["accountant"],
    scoped: [],
  },
  draft_supplier_return: {
    label: "Draft a supplier return",
    allow: ["warehouse", "accountant"],
    scoped: [],
  },
  confirm_supplier_defect: {
    label: "Confirm a supplier defect",
    allow: ["workshop_manager"],
    scoped: [],
  },
  post_supplier_return: {
    label: "Post a supplier return",
    allow: ["accountant"],
    scoped: [],
  },
  dispatch_to_silk_shop: {
    label: "Dispatch to the silk shop",
    allow: ["warehouse", "accountant"],
    scoped: [],
  },
  draft_print_return: {
    label: "Draft a print return",
    allow: ["warehouse", "accountant"],
    scoped: [],
  },
  post_print_return: {
    label: "Post a print return",
    allow: ["accountant"],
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
    allow: ["director", "workshop_manager", "accountant"],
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
    allow: ["workshop_manager"],
    scoped: [],
  },
  record_quantity_lock: {
    label: "Record the quantity lock",
    allow: ["accountant"],
    scoped: [],
  },
  post_unit_settlement: {
    label: "Post a unit settlement",
    allow: ["accountant"],
    scoped: [],
  },
  draft_delivery_note_with_one_photo: {
    label: "Draft a delivery note with one photo",
    allow: ["sales", "warehouse"],
    scoped: [],
  },
  confirm_delivery: {
    label: "Confirm delivery",
    allow: ["director", "accountant", "sales"],
    scoped: [],
  },
  cancel_or_close_draft: {
    label: "Cancel or close a draft",
    allow: ["director", "workshop_manager", "accountant", "sales"],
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
    allow: ["accountant"],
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

export const APPROVAL_ACTIONS: readonly ActionCode[] = [
  "approve_payment_voucher",
  "approve_cash_refund",
  "enter_or_approve_draft_price",
  "let_prepaid_order_proceed_below_required_deposit",
  "submit_money_in_voucher",
  "post_receipt",
  "post_supplier_return",
  "post_print_return",
  "confirm_supplier_defect",
  "post_unit_settlement",
  "record_quantity_lock",
  "confirm_delivery",
  "cancel_or_close_draft",
  "cancel_confirmed_order",
  "correct_step_report",
  "unlock_locked_account",
  "deactivate_partner",
  "record_stock_adjustment",
  "record_scrap_sale",
  "set_customer_to_postpaid",
];

export function isApproval(action: ActionCode): boolean {
  return APPROVAL_ACTIONS.includes(action);
}

export function can(role: Role, action: ActionCode): "allow" | "deny" | "scoped" {
  const row = ACTION_MATRIX[action];
  const granted = row.allow as readonly Role[];
  const except = (row as { except?: readonly Role[] }).except ?? [];
  if (except.includes(role)) return "deny";
  if (granted.includes(role)) return "allow";
  if (isApproval(action)) {
    const lowest = Math.max(...granted.map((entry) => ROLE_RANK[entry]));
    if (ROLE_RANK[role] < lowest) return "allow";
  }
  const scoped: readonly { role: Role; note: string }[] = row.scoped;
  if (scoped.some((entry) => entry.role === role)) return "scoped";
  return "deny";
}
