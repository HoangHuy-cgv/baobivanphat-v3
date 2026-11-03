import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { CustomerStatus, PaymentMode } from "./model/customer.ts";
import type { SupplierKind } from "./model/supplier.ts";

export const customer = sqliteTable(
  "customer",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    paymentMode: text("payment_mode").$type<PaymentMode>().notNull(),
    salespersonId: text("salesperson_id"),
    status: text("status").$type<CustomerStatus>().notNull().default("active"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("customer_status_code").on(table.status, table.code)],
);

export const supplier = sqliteTable(
  "supplier",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    kind: text("kind").$type<SupplierKind>().notNull(),
    paymentMode: text("payment_mode").$type<PaymentMode>().notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    check("supplier_kind_allowed", sql`${table.kind} in ('material', 'silk')`),
    check(
      "supplier_payment_mode_allowed",
      sql`${table.paymentMode} in ('prepaid', 'postpaid')`,
    ),
    check(
      "supplier_silk_postpaid",
      sql`${table.kind} <> 'silk' or ${table.paymentMode} = 'postpaid'`,
    ),
  ],
);

export const material = sqliteTable("material", {
  id: text("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});
