import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { PartnerStatus, PaymentMode, SupplierKind } from "./model/partner.ts";

export const partner = sqliteTable(
  "partner",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    taxCode: text("tax_code"),
    isCustomer: integer("is_customer", { mode: "boolean" }).notNull(),
    customerPaymentMode: text("customer_payment_mode").$type<PaymentMode>(),
    salespersonId: text("salesperson_id"),
    isSupplier: integer("is_supplier", { mode: "boolean" }).notNull(),
    supplierKind: text("supplier_kind").$type<SupplierKind>(),
    supplierPaymentMode: text("supplier_payment_mode").$type<PaymentMode>(),
    status: text("status").$type<PartnerStatus>().notNull().default("active"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("partner_status_code").on(table.status, table.code),
    check("partner_has_role", sql`${table.isCustomer} = 1 or ${table.isSupplier} = 1`),
    check(
      "partner_customer_payment_mode",
      sql`(${table.isCustomer} = 1) = (${table.customerPaymentMode} is not null)`,
    ),
    check(
      "partner_customer_payment_mode_allowed",
      sql`${table.customerPaymentMode} in ('prepaid', 'postpaid')`,
    ),
    check(
      "partner_salesperson_needs_customer",
      sql`${table.isCustomer} = 1 or ${table.salespersonId} is null`,
    ),
    check(
      "partner_supplier_kind",
      sql`(${table.isSupplier} = 1) = (${table.supplierKind} is not null)`,
    ),
    check("partner_kind_allowed", sql`${table.supplierKind} in ('material', 'silk')`),
    check(
      "partner_supplier_payment_mode",
      sql`(${table.isSupplier} = 1) = (${table.supplierPaymentMode} is not null)`,
    ),
    check(
      "partner_supplier_payment_mode_allowed",
      sql`${table.supplierPaymentMode} in ('prepaid', 'postpaid')`,
    ),
    check(
      "partner_silk_postpaid",
      sql`${table.supplierKind} <> 'silk' or ${table.supplierPaymentMode} = 'postpaid'`,
    ),
    check("partner_status_allowed", sql`${table.status} in ('active', 'inactive')`),
  ],
);

export const material = sqliteTable("material", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});
