import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const salesOrder = sqliteTable(
  "sales_order",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    customerId: text("customer_id").notNull(),
    brand: text("brand"),
    paymentMode: text("payment_mode").notNull(),
    vatRate: integer("vat_rate").notNull().default(8),
    orderType: text("order_type"),
    designFileKey: text("design_file_key"),
    designFileAt: integer("design_file_at", { mode: "timestamp" }),
    state: text("state").notNull().default("draft"),
    sentAt: integer("sent_at", { mode: "timestamp" }),
    firstSentAt: integer("first_sent_at", { mode: "timestamp" }),
    purchaseNoted: integer("purchase_noted", { mode: "boolean" }).notNull().default(false),
    cylinderQuantity: integer("cylinder_quantity").notNull().default(0),
    cylinderUnitPrice: integer("cylinder_unit_price").notNull().default(0),
    plateFee: integer("plate_fee").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("sales_order_customer_state").on(table.customerId, table.state),
    check("sales_order_state_allowed", sql`${table.state} in ('draft', 'sale', 'cancel')`),
    check(
      "sales_order_payment_mode_allowed",
      sql`${table.paymentMode} in ('prepaid', 'postpaid')`,
    ),
    check(
      "sales_order_type_allowed",
      sql`${table.orderType} is null or ${table.orderType} in ('new_print', 'reprint', 'reprint_edit')`,
    ),
    check("sales_order_vat_rate", sql`${table.vatRate} = 8`),
    check(
      "sales_order_tool_amounts",
      sql`${table.cylinderQuantity} >= 0 and ${table.cylinderUnitPrice} >= 0 and ${table.plateFee} >= 0`,
    ),
  ],
);

export const salesOrderLine = sqliteTable(
  "sales_order_line",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => salesOrder.id),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    productGroup: text("product_group").notNull(),
    printType: text("print_type").notNull(),
    route: text("route"),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price"),
    deliveryDate: text("delivery_date"),
    specJson: text("spec_json").notNull(),
    bomVersion: integer("bom_version"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("sales_order_line_order").on(table.orderId),
    check(
      "sales_order_line_group_allowed",
      sql`${table.productGroup} in ('laminated_pouch', 'laminated_roll', 'single_film_pouch', 'tui_ngcs')`,
    ),
    check(
      "sales_order_line_print_allowed",
      sql`${table.printType} in ('no_print', 'silk_screen', 'rotogravure', 'offset')`,
    ),
    check(
      "sales_order_line_route_allowed",
      sql`${table.route} is null or ${table.route} in ('in_house', 'combine', 'trading')`,
    ),
    check("sales_order_line_quantity_positive", sql`${table.quantity} > 0`),
    check(
      "sales_order_line_price_positive",
      sql`${table.unitPrice} is null or ${table.unitPrice} > 0`,
    ),
  ],
);

export const salesQuantityLock = sqliteTable(
  "sales_quantity_lock",
  {
    id: text("id").primaryKey(),
    lineId: text("line_id")
      .notNull()
      .unique()
      .references(() => salesOrderLine.id),
    quantity: integer("quantity").notNull(),
    actorId: text("actor_id").notNull(),
    at: integer("at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("sales_quantity_lock_line_unique").on(table.lineId),
    check("sales_quantity_lock_positive", sql`${table.quantity} > 0`),
  ],
);
