import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const cashVoucher = sqliteTable(
  "cash_voucher",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    kind: text("kind").notNull(),
    category: text("category").notNull(),
    partnerId: text("partner_id"),
    employeeId: text("employee_id"),
    account: text("account").notNull(),
    unit: text("unit").notNull().default("van_phat"),
    amount: integer("amount").notNull(),
    state: text("state").notNull().default("draft"),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    postedBy: text("posted_by"),
    postedAt: integer("posted_at", { mode: "timestamp" }),
    settlementMonth: text("settlement_month"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("cash_voucher_partner_state").on(table.partnerId, table.state),
    index("cash_voucher_unit_created").on(table.unit, table.createdAt),
    check("cash_voucher_kind_allowed", sql`${table.kind} in ('receive', 'pay')`),
    check(
      "cash_voucher_category_allowed",
      sql`${table.category} in ('customer_receipt', 'scrap_sale', 'advance_return', 'bank_interest', 'supplier_refund', 'other', 'supplier_payment', 'customer_refund', 'salary', 'staff_advance', 'raw_material_purchase', 'tools_purchase', 'machinery_purchase', 'tax_payment', 'social_insurance', 'operations', 'loan_interest', 'logistics', 'office_expense')`,
    ),
    check(
      "cash_voucher_account_allowed",
      sql`${table.account} in ('cash', 'sacom', 'acb', 'vietcom')`,
    ),
    check("cash_voucher_unit_allowed", sql`${table.unit} in ('van_phat', 'blowing_machine')`),
    check("cash_voucher_amount_positive", sql`${table.amount} > 0`),
    check("cash_voucher_state_allowed", sql`${table.state} in ('draft', 'posted', 'cancel')`),
    check(
      "cash_voucher_salary_employee",
      sql`${table.category} <> 'salary' or (${table.employeeId} is not null and ${table.partnerId} is null)`,
    ),
    check(
      "cash_voucher_partner_required",
      sql`${table.category} not in ('customer_receipt', 'customer_refund', 'supplier_payment', 'supplier_refund') or ${table.partnerId} is not null`,
    ),
  ],
);

export const cashTransfer = sqliteTable(
  "cash_transfer",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    fromAccount: text("from_account").notNull(),
    toAccount: text("to_account").notNull(),
    unit: text("unit").notNull().default("van_phat"),
    amount: integer("amount").notNull(),
    note: text("note"),
    state: text("state").notNull().default("posted"),
    createdBy: text("created_by").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("cash_transfer_created").on(table.createdAt),
    check(
      "cash_transfer_accounts_allowed",
      sql`${table.fromAccount} in ('cash', 'sacom', 'acb', 'vietcom') and ${table.toAccount} in ('cash', 'sacom', 'acb', 'vietcom')`,
    ),
    check("cash_transfer_accounts_differ", sql`${table.fromAccount} <> ${table.toAccount}`),
    check("cash_transfer_amount_positive", sql`${table.amount} > 0`),
    check("cash_transfer_unit_allowed", sql`${table.unit} in ('van_phat', 'blowing_machine')`),
    check("cash_transfer_state_allowed", sql`${table.state} in ('posted', 'cancel')`),
  ],
);

export const blowingMonthClose = sqliteTable(
  "blowing_month_close",
  {
    month: text("month").primaryKey(),
    revenue: integer("revenue").notNull(),
    cost: integer("cost").notNull(),
    result: integer("result").notNull(),
    vpShare: integer("vp_share").notNull(),
    tnShare: integer("tn_share").notNull(),
    closedBy: text("closed_by").notNull(),
    closedAt: integer("closed_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    check("blowing_month_close_revenue_non_negative", sql`${table.revenue} >= 0`),
    check("blowing_month_close_cost_non_negative", sql`${table.cost} >= 0`),
    check(
      "blowing_month_close_result_matches",
      sql`${table.result} = ${table.revenue} - ${table.cost}`,
    ),
    check(
      "blowing_month_close_shares_match",
      sql`${table.vpShare} + ${table.tnShare} = ${table.result}`,
    ),
  ],
);

export const cashVoucherLine = sqliteTable(
  "cash_voucher_line",
  {
    id: text("id").primaryKey(),
    cashVoucherId: text("cash_voucher_id")
      .notNull()
      .references(() => cashVoucher.id),
    referenceType: text("reference_type").notNull(),
    referenceId: text("reference_id").notNull(),
    allocatedAmount: integer("allocated_amount").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("cash_voucher_line_voucher").on(table.cashVoucherId),
    index("cash_voucher_line_ref").on(table.referenceType, table.referenceId),
    check(
      "cash_voucher_line_ref_allowed",
      sql`${table.referenceType} in ('sales_order', 'purchase_order', 'receipt', 'print_job', 'cash_voucher')`,
    ),
    check("cash_voucher_line_amount_positive", sql`${table.allocatedAmount} > 0`),
  ],
);
