import type { Env } from "../../platform/public.ts";
import type { ScrapKind, WorkOrderOrigin, WorkOrderState, WorkStep } from "../model/production.ts";

export type WorkOrderRow = {
  id: string;
  code: string;
  origin: WorkOrderOrigin;
  salesOrderId: string | null;
  salesOrderLineId: string | null;
  productId: string;
  productName: string;
  productGroup: string;
  printType: string;
  route: string | null;
  quantityMicros: number;
  state: WorkOrderState;
  note: string | null;
  reworkOfId: string | null;
  createdBy: string;
  createdAt: Date;
  approvedAt: Date | null;
  doneAt: Date | null;
  updatedAt: Date;
};

export type MaterialLineRow = {
  id: string;
  workOrderId: string;
  materialId: string;
  productId: string | null;
  unit: string;
  warehouse: string;
  quantityMicros: number;
  createdAt: Date;
};

export type IssueRow = {
  id: string;
  workOrderId: string;
  kind: "issue" | "issue_return";
  materialId: string;
  productId: string | null;
  unit: string;
  quantityMicros: number;
  note: string | null;
  createdBy: string;
  createdAt: Date;
};

export type StepRow = {
  id: string;
  workOrderId: string;
  step: WorkStep;
  sequence: number;
  machine: string | null;
  state: "open" | "done";
  goodMicros: number;
  scrapRecorded: boolean;
  wasteWarning: boolean;
  reportedBy: string | null;
  reportedAt: Date | null;
};

export type ScrapRow = {
  id: string;
  stepId: string;
  kind: ScrapKind;
  quantityMicros: number;
};

type OrderDbRow = {
  id: string;
  code: string;
  origin: string;
  sales_order_id: string | null;
  sales_order_line_id: string | null;
  product_id: string;
  product_name: string;
  product_group: string;
  print_type: string;
  route: string | null;
  quantity_micros: number;
  state: string;
  note: string | null;
  rework_of_id: string | null;
  created_by: string;
  created_at: number;
  approved_at: number | null;
  done_at: number | null;
  updated_at: number;
};

function instant(value: number | null): Date | null {
  return value === null ? null : new Date(Number(value) * 1000);
}

function orderOf(row: OrderDbRow): WorkOrderRow {
  return {
    id: row.id,
    code: row.code,
    origin: row.origin as WorkOrderOrigin,
    salesOrderId: row.sales_order_id,
    salesOrderLineId: row.sales_order_line_id,
    productId: row.product_id,
    productName: row.product_name,
    productGroup: row.product_group,
    printType: row.print_type,
    route: row.route,
    quantityMicros: Number(row.quantity_micros),
    state: row.state as WorkOrderState,
    note: row.note,
    reworkOfId: row.rework_of_id,
    createdBy: row.created_by,
    createdAt: new Date(Number(row.created_at) * 1000),
    approvedAt: instant(row.approved_at),
    doneAt: instant(row.done_at),
    updatedAt: new Date(Number(row.updated_at) * 1000),
  };
}

const ORDER_COLUMNS =
  "id, code, origin, sales_order_id, sales_order_line_id, product_id, product_name, product_group, " +
  "print_type, route, quantity_micros, state, note, rework_of_id, created_by, created_at, approved_at, done_at, updated_at";

export async function listWorkOrderRows(env: Env): Promise<WorkOrderRow[]> {
  const result = await env.DB.prepare(
    `select ${ORDER_COLUMNS} from work_order order by created_at desc, code desc`,
  ).all<OrderDbRow>();
  return (result.results ?? []).map(orderOf);
}

export async function readWorkOrderRow(env: Env, id: string): Promise<WorkOrderRow | null> {
  const row = await env.DB.prepare(`select ${ORDER_COLUMNS} from work_order where id = ?`)
    .bind(id)
    .first<OrderDbRow>();
  return row === null ? null : orderOf(row);
}

export async function listLineWorkOrders(env: Env, lineId: string): Promise<WorkOrderRow[]> {
  const result = await env.DB.prepare(
    `select ${ORDER_COLUMNS} from work_order where sales_order_line_id = ? order by created_at, code`,
  )
    .bind(lineId)
    .all<OrderDbRow>();
  return (result.results ?? []).map(orderOf);
}

export async function listMaterialRows(env: Env, workOrderIds: readonly string[]): Promise<MaterialLineRow[]> {
  if (workOrderIds.length === 0) return [];
  const marks = workOrderIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select id, work_order_id, material_id, product_id, unit, warehouse, quantity_micros, created_at ` +
      `from work_order_material where work_order_id in (${marks}) order by created_at, id`,
  )
    .bind(...workOrderIds)
    .all<{
      id: string;
      work_order_id: string;
      material_id: string;
      product_id: string | null;
      unit: string;
      warehouse: string;
      quantity_micros: number;
      created_at: number;
    }>();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    workOrderId: row.work_order_id,
    materialId: row.material_id,
    productId: row.product_id,
    unit: row.unit,
    warehouse: row.warehouse,
    quantityMicros: Number(row.quantity_micros),
    createdAt: new Date(Number(row.created_at) * 1000),
  }));
}

export async function listIssueRows(env: Env, workOrderIds: readonly string[]): Promise<IssueRow[]> {
  if (workOrderIds.length === 0) return [];
  const marks = workOrderIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select id, work_order_id, kind, material_id, product_id, unit, quantity_micros, note, created_by, created_at ` +
      `from work_order_issue where work_order_id in (${marks}) order by created_at, id`,
  )
    .bind(...workOrderIds)
    .all<{
      id: string;
      work_order_id: string;
      kind: string;
      material_id: string;
      product_id: string | null;
      unit: string;
      quantity_micros: number;
      note: string | null;
      created_by: string;
      created_at: number;
    }>();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    workOrderId: row.work_order_id,
    kind: row.kind as IssueRow["kind"],
    materialId: row.material_id,
    productId: row.product_id,
    unit: row.unit,
    quantityMicros: Number(row.quantity_micros),
    note: row.note,
    createdBy: row.created_by,
    createdAt: new Date(Number(row.created_at) * 1000),
  }));
}

export async function listStepRows(env: Env, workOrderIds: readonly string[]): Promise<StepRow[]> {
  if (workOrderIds.length === 0) return [];
  const marks = workOrderIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select id, work_order_id, step, sequence, machine, state, good_micros, scrap_recorded, waste_warning, reported_by, reported_at ` +
      `from work_order_step where work_order_id in (${marks}) order by work_order_id, sequence`,
  )
    .bind(...workOrderIds)
    .all<{
      id: string;
      work_order_id: string;
      step: string;
      sequence: number;
      machine: string | null;
      state: string;
      good_micros: number;
      scrap_recorded: number;
      waste_warning: number;
      reported_by: string | null;
      reported_at: number | null;
    }>();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    workOrderId: row.work_order_id,
    step: row.step as WorkStep,
    sequence: Number(row.sequence),
    machine: row.machine,
    state: row.state as "open" | "done",
    goodMicros: Number(row.good_micros),
    scrapRecorded: Number(row.scrap_recorded) === 1,
    wasteWarning: Number(row.waste_warning) === 1,
    reportedBy: row.reported_by,
    reportedAt: instant(row.reported_at),
  }));
}

export async function listScrapRows(env: Env, stepIds: readonly string[]): Promise<ScrapRow[]> {
  if (stepIds.length === 0) return [];
  const marks = stepIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select id, step_id, kind, quantity_micros from work_order_step_scrap where step_id in (${marks}) order by kind`,
  )
    .bind(...stepIds)
    .all<{ id: string; step_id: string; kind: string; quantity_micros: number }>();
  return (result.results ?? []).map((row) => ({
    id: row.id,
    stepId: row.step_id,
    kind: row.kind as ScrapKind,
    quantityMicros: Number(row.quantity_micros),
  }));
}

export function producedOf(steps: readonly StepRow[], terminal: WorkStep | null): number {
  if (terminal === null) return 0;
  const row = steps.find((step) => step.step === terminal);
  return row === undefined ? 0 : row.goodMicros;
}
