import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const workOrder = sqliteTable(
  "work_order",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    origin: text("origin").notNull(),
    salesOrderId: text("sales_order_id"),
    salesOrderLineId: text("sales_order_line_id"),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    productGroup: text("product_group").notNull(),
    printType: text("print_type").notNull(),
    route: text("route"),
    quantityMicros: integer("quantity_micros").notNull(),
    laminateTargetMicros: integer("laminate_target_micros"),
    state: text("state").notNull().default("draft"),
    note: text("note"),
    reworkOfId: text("rework_of_id"),
    createdBy: text("created_by").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    approvedAt: integer("approved_at", { mode: "timestamp" }),
    doneAt: integer("done_at", { mode: "timestamp" }),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("work_order_code_unique").on(table.code),
    index("work_order_state").on(table.state),
    index("work_order_sales_line").on(
      table.salesOrderId,
      table.salesOrderLineId,
    ),
    check(
      "work_order_origin_allowed",
      sql`${table.origin} in ('sales', 'stock')`,
    ),
    check(
      "work_order_state_allowed",
      sql`${table.state} in ('draft', 'ready', 'in_progress', 'done', 'cancel')`,
    ),
    check(
      "work_order_product_group_allowed",
      sql`${table.productGroup} in ('laminated_pouch', 'laminated_roll', 'single_film_pouch', 'tui_ngcs')`,
    ),
    check(
      "work_order_print_type_allowed",
      sql`${table.printType} in ('no_print', 'silk_screen', 'rotogravure', 'offset')`,
    ),
    check(
      "work_order_route_allowed",
      sql`${table.route} is null or ${table.route} in ('in_house', 'combine', 'trading')`,
    ),
    check("work_order_quantity_positive", sql`${table.quantityMicros} > 0`),
    check(
      "work_order_sales_line",
      sql`(${table.origin} = 'sales') = (${table.salesOrderId} is not null and ${table.salesOrderLineId} is not null)`,
    ),
    check(
      "work_order_stock_scope",
      sql`${table.origin} <> 'stock' or (${table.productGroup} = 'tui_ngcs' and ${table.salesOrderId} is null and ${table.salesOrderLineId} is null)`,
    ),
    check(
      "work_order_done_at",
      sql`${table.state} <> 'done' or ${table.doneAt} is not null`,
    ),
  ],
);

export const workOrderMaterial = sqliteTable(
  "work_order_material",
  {
    id: text("id").primaryKey(),
    workOrderId: text("work_order_id").notNull(),
    materialId: text("material_id").notNull(),
    productId: text("product_id"),
    unit: text("unit").notNull(),
    warehouse: text("warehouse").notNull().default("van_phat"),
    quantityMicros: integer("quantity_micros").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("work_order_material_line").on(
      table.workOrderId,
      table.materialId,
    ),
    check(
      "work_order_material_quantity_positive",
      sql`${table.quantityMicros} > 0`,
    ),
    check(
      "work_order_material_unit_allowed",
      sql`${table.unit} in ('meter', 'kg', 'piece', 'roll')`,
    ),
    check(
      "work_order_material_warehouse_allowed",
      sql`${table.warehouse} = 'van_phat'`,
    ),
  ],
);

export const workOrderIssue = sqliteTable(
  "work_order_issue",
  {
    id: text("id").primaryKey(),
    workOrderId: text("work_order_id").notNull(),
    kind: text("kind").notNull(),
    materialId: text("material_id").notNull(),
    productId: text("product_id"),
    unit: text("unit").notNull(),
    quantityMicros: integer("quantity_micros").notNull(),
    note: text("note"),
    createdBy: text("created_by").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("work_order_issue_order").on(table.workOrderId, table.createdAt),
    check(
      "work_order_issue_kind_allowed",
      sql`${table.kind} in ('issue', 'issue_return')`,
    ),
    check(
      "work_order_issue_signed",
      sql`(${table.kind} = 'issue' and ${table.quantityMicros} > 0) or (${table.kind} = 'issue_return' and ${table.quantityMicros} < 0)`,
    ),
    check(
      "work_order_issue_unit_allowed",
      sql`${table.unit} in ('meter', 'kg', 'piece', 'roll')`,
    ),
  ],
);

export const workOrderStep = sqliteTable(
  "work_order_step",
  {
    id: text("id").primaryKey(),
    workOrderId: text("work_order_id").notNull(),
    step: text("step").notNull(),
    sequence: integer("sequence").notNull(),
    machine: text("machine"),
    state: text("state").notNull().default("open"),
    goodMicros: integer("good_micros").notNull().default(0),
    scrapRecorded: integer("scrap_recorded").notNull().default(0),
    wasteWarning: integer("waste_warning").notNull().default(0),
    reportedBy: text("reported_by"),
    reportedAt: integer("reported_at", { mode: "timestamp" }),
  },
  (table) => [
    uniqueIndex("work_order_step_sequence").on(
      table.workOrderId,
      table.sequence,
    ),
    uniqueIndex("work_order_step_step").on(table.workOrderId, table.step),
    check(
      "work_order_step_allowed",
      sql`${table.step} in ('laminate', 'cut', 'fit_spout', 'fit_handle', 'fit_tag')`,
    ),
    check("work_order_step_sequence", sql`${table.sequence} >= 1`),
    check(
      "work_order_step_state_allowed",
      sql`${table.state} in ('open', 'done')`,
    ),
    check("work_order_step_good", sql`${table.goodMicros} >= 0`),
    check(
      "work_order_step_scrap_recorded",
      sql`${table.state} <> 'done' or ${table.scrapRecorded} = 1`,
    ),
  ],
);

export const workOrderStage = sqliteTable(
  "work_order_stage",
  {
    id: text("id").primaryKey(),
    workOrderId: text("work_order_id").notNull(),
    stage: text("stage").notNull(),
    sequence: integer("sequence").notNull(),
    outputMicros: integer("output_micros").notNull().default(0),
    claimedAt: integer("claimed_at", { mode: "timestamp" }),
    doneAt: integer("done_at", { mode: "timestamp" }),
    scrapKind: text("scrap_kind"),
    scrapMicros: integer("scrap_micros"),
    reportedBy: text("reported_by"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("work_order_stage_step").on(table.workOrderId, table.stage),
    uniqueIndex("work_order_stage_sequence").on(
      table.workOrderId,
      table.sequence,
    ),
    index("work_order_stage_stage").on(table.stage),
    check(
      "work_order_stage_allowed",
      sql`${table.stage} in ('laminate', 'cut', 'accessories')`,
    ),
    check("work_order_stage_sequence", sql`${table.sequence} >= 1`),
    check("work_order_stage_output", sql`${table.outputMicros} >= 0`),
    check(
      "work_order_stage_scrap_kind",
      sql`${table.scrapKind} is null or ${table.scrapKind} in ('blown_plastic', 'laminated_film', 'mono_film')`,
    ),
    check(
      "work_order_stage_scrap",
      sql`${table.scrapMicros} is null or (${table.scrapMicros} >= 0 and (${table.scrapMicros} = 0 or ${table.scrapKind} is not null))`,
    ),
    check(
      "work_order_stage_tick",
      sql`(${table.doneAt} is null and ${table.scrapMicros} is null) or (${table.doneAt} is not null and ${table.scrapMicros} is not null)`,
    ),
  ],
);

export const workOrderFlag = sqliteTable(
  "work_order_flag",
  {
    workOrderId: text("work_order_id").primaryKey(),
    priority: integer("priority").notNull().default(0),
    pausedAt: integer("paused_at", { mode: "timestamp" }),
    pauseReason: text("pause_reason"),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    check("work_order_flag_priority", sql`${table.priority} in (0, 1)`),
    check(
      "work_order_flag_pause",
      sql`(${table.pausedAt} is null) = (${table.pauseReason} is null)`,
    ),
    check(
      "work_order_flag_reason",
      sql`${table.pauseReason} is null or length(trim(${table.pauseReason})) > 0`,
    ),
  ],
);

export const workOrderStepScrap = sqliteTable(
  "work_order_step_scrap",
  {
    id: text("id").primaryKey(),
    stepId: text("step_id").notNull(),
    kind: text("kind").notNull(),
    quantityMicros: integer("quantity_micros").notNull(),
  },
  (table) => [
    uniqueIndex("work_order_step_scrap_kind").on(table.stepId, table.kind),
    check(
      "work_order_step_scrap_kind_allowed",
      sql`${table.kind} in ('blown_plastic', 'laminated_film', 'mono_film')`,
    ),
    check("work_order_step_scrap_quantity", sql`${table.quantityMicros} >= 0`),
  ],
);
