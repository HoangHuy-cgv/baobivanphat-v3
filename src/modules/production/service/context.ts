import type { Env } from "../../platform/public.ts";
import {
  listMaterials,
  readBomLines,
  readProducts,
  type CatalogMaterial,
  type CatalogProduct,
} from "../../catalog/public.ts";
import {
  appendStockMovements,
  stockBalanceMicros,
  type StockMovement,
  type StockUnit,
  type StockWarehouse,
} from "../../supply/public.ts";
import { ProductionError } from "../model/production.ts";
import {
  listIssueRows,
  listMaterialRows,
  listScrapRows,
  listStepRows,
  readWorkOrderRow,
  type IssueRow,
  type MaterialLineRow,
  type ScrapRow,
  type StepRow,
  type WorkOrderRow,
} from "./store.ts";

export type ProductionContext = {
  order: WorkOrderRow;
  materials: MaterialLineRow[];
  issues: IssueRow[];
  steps: StepRow[];
  scraps: ScrapRow[];
  product: CatalogProduct | undefined;
  catalogMaterials: Map<string, CatalogMaterial>;
};

export async function loadContext(env: Env, id: string): Promise<ProductionContext> {
  const order = await readWorkOrderRow(env, id);
  if (order === null) throw new ProductionError("work_order_not_found", `${id} names no work order`);
  const [materials, issues, steps] = await Promise.all([
    listMaterialRows(env, [order.id]),
    listIssueRows(env, [order.id]),
    listStepRows(env, [order.id]),
  ]);
  const scraps = await listScrapRows(env, steps.map((step) => step.id));
  const [products, catalog] = await Promise.all([
    readProducts(env, [order.productId]),
    listMaterials(env),
  ]);
  return {
    order,
    materials,
    issues,
    steps,
    scraps,
    product: products.get(order.productId),
    catalogMaterials: new Map(catalog.map((material) => [material.id, material])),
  };
}

export async function readBomFor(env: Env, productId: string): Promise<{ materialId: string; quantityMicros: number }[]> {
  const lines = await readBomLines(env, [productId]);
  return lines.get(productId) ?? [];
}

export async function assertIssueCovered(
  env: Env,
  rows: readonly { materialId: string; productId: string | null; warehouse: StockWarehouse; unit: StockUnit; quantityMicros: number }[],
  code: "insufficient_raw_material" | "negative_stock",
): Promise<void> {
  const needed = new Map<
    string,
    { materialId: string; productId: string | null; warehouse: StockWarehouse; delta: number }
  >();
  for (const row of rows) {
    const key = `${row.materialId}|${row.productId ?? ""}|${row.warehouse}`;
    const entry = needed.get(key) ?? {
      materialId: row.materialId,
      productId: row.productId,
      warehouse: row.warehouse,
      delta: 0,
    };
    entry.delta += row.quantityMicros;
    needed.set(key, entry);
  }
  for (const entry of needed.values()) {
    if (entry.delta >= 0) continue;
    const balance = await stockBalanceMicros(env, entry.warehouse, entry.materialId, entry.productId);
    if (balance + entry.delta < 0) {
      throw new ProductionError(code, "the stock balance cannot cover the material issue");
    }
  }
}

export function workOrderMovement(input: {
  move: StockMovement["move"];
  materialId: string | null;
  productId: string | null;
  warehouse: StockWarehouse;
  unit: StockUnit;
  quantityMicros: number;
  workOrderId: string;
  lineId: string | null;
}): StockMovement {
  return {
    move: input.move,
    materialId: input.materialId,
    productId: input.productId,
    warehouse: input.warehouse,
    unit: input.unit,
    quantityMicros: input.quantityMicros,
    referenceType: "work_order" as StockMovement["referenceType"],
    referenceId: input.workOrderId,
    referenceLineId: input.lineId,
  };
}

export async function postMovements(
  env: Env,
  createdBy: string,
  movements: readonly StockMovement[],
  at: Date,
): Promise<void> {
  if (movements.length === 0) return;
  await appendStockMovements(env, createdBy, movements, at);
}
