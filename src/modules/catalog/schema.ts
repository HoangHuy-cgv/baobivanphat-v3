import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import type { CustomerStatus, PaymentMode } from "./model/customer.ts";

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
