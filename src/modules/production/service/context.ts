import type { Env } from "../../platform/public.ts";
import {
  listMaterials,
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
  listFlagRows,
  listIssueRows,
  listMaterialRows,
  listStageRows,
  readWorkOrderRow,
  type FlagRow,
  type IssueRow,
  type MaterialLineRow,
  type StageRow,
  type WorkOrderRow,
} from "./store.ts";

export type ProductionContext = {
  order: WorkOrderRow;
  flag: FlagRow;
  materials: MaterialLineRow[];
  issues: IssueRow[];
  stages: StageRow[];
  product: CatalogProduct | undefined;
  catalogMaterials: Map<string, CatalogMaterial>;
};

function defaultFlag(workOrderId: string, updatedAt: Date): FlagRow {
  return {
    workOrderId,
    priority: false,
    pausedAt: null,
    pauseReason: null,
    updatedAt,
  };
}

export async function loadContext(
  env: Env,
  id: string,
): Promise<ProductionContext> {
  const order = await readWorkOrderRow(env, id);
  if (order === null)
    throw new ProductionError(
      "work_order_not_found",
      `${id} names no work order`,
    );
  const [materials, issues, stages, flags] = await Promise.all([
    listMaterialRows(env, [order.id]),
    listIssueRows(env, [order.id]),
    listStageRows(env, [order.id]),
    listFlagRows(env, [order.id]),
  ]);
  const [products, catalog] = await Promise.all([
    readProducts(env, [order.productId]),
    listMaterials(env),
  ]);
  return {
    order,
    flag: flags[0] ?? defaultFlag(order.id, order.updatedAt),
    materials,
    issues,
    stages,
    product: products.get(order.productId),
    catalogMaterials: new Map(
      catalog.map((material) => [material.id, material]),
    ),
  };
}

export async function assertIssueCovered(
  env: Env,
  rows: readonly {
    materialId: string;
    productId: string | null;
    warehouse: StockWarehouse;
    unit: StockUnit;
    quantityMicros: number;
  }[],
  code: "insufficient_raw_material" | "negative_stock",
): Promise<void> {
  const needed = new Map<
    string,
    {
      materialId: string;
      productId: string | null;
      warehouse: StockWarehouse;
      delta: number;
    }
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
    const balance = await stockBalanceMicros(
      env,
      entry.warehouse,
      entry.materialId,
      entry.productId,
    );
    if (balance + entry.delta < 0) {
      throw new ProductionError(
        code,
        "the stock balance cannot cover the material issue",
      );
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
    referenceType: "work_order",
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
