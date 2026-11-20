import type { Env } from "../../platform/public.ts";
import {
  listMaterials,
  readBomLines,
  readProducts,
  type CatalogProduct,
} from "../../catalog/public.ts";
import { listOrderViews, type OrderView } from "../../sales/public.ts";
import { toQuantity } from "../../supply/public.ts";
import { productUnit, stepPlan, type WorkOrderOrigin } from "../model/production.ts";
import { json, withSession } from "./session.ts";
import { listStepRows, listWorkOrderRows, type StepRow, type WorkOrderRow } from "./store.ts";
import {
  productionBoardView,
  productionOptionsView,
  type MaterialOption,
  type SalesOrderOption,
  type StockProductOption,
  type WorkOrderCard,
} from "./views.ts";

export type SalesIndex = {
  orders: OrderView[];
  byOrderId: Map<string, OrderView>;
  byLineId: Map<string, { order: OrderView; line: OrderView["lines"][number] }>;
};

export async function readSalesIndex(env: Env): Promise<SalesIndex> {
  const orders = await listOrderViews(env);
  const byOrderId = new Map(orders.map((order) => [order.id, order]));
  const byLineId = new Map<string, { order: OrderView; line: OrderView["lines"][number] }>();
  for (const order of orders) {
    for (const line of order.lines) byLineId.set(line.id, { order, line });
  }
  return { orders, byOrderId, byLineId };
}

export function producedMicrosOf(order: WorkOrderRow, steps: readonly StepRow[]): number {
  const terminal = order.productGroup === "laminated_roll" ? "laminate" : "cut";
  const row = steps.find((step) => step.step === terminal);
  return row === undefined ? 0 : row.goodMicros;
}

function cardOf(order: WorkOrderRow, steps: readonly StepRow[], sales: SalesIndex): WorkOrderCard {
  const salesOrder = order.salesOrderId === null ? null : (sales.byOrderId.get(order.salesOrderId) ?? null);
  return {
    id: order.id,
    code: order.code,
    state: order.state,
    origin: order.origin,
    productName: order.productName,
    productGroup: order.productGroup,
    customerName: salesOrder?.customer.name ?? null,
    quantity: toQuantity(order.quantityMicros),
    unit: productUnit(order.productGroup),
    producedQuantity: toQuantity(producedMicrosOf(order, steps)),
    stepsDone: steps.filter((step) => step.state === "done").length,
    stepsTotal: steps.length,
    createdAt: order.createdAt.toISOString(),
    wasteWarning: steps.some((step) => step.wasteWarning),
  };
}

export async function productionBoard(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true }, async () => {
    const rows = await listWorkOrderRows(env);
    const [steps, sales] = await Promise.all([
      listStepRows(env, rows.map((row) => row.id)),
      readSalesIndex(env),
    ]);
    const stepsByOrder = new Map<string, StepRow[]>();
    for (const step of steps) {
      const list = stepsByOrder.get(step.workOrderId) ?? [];
      list.push(step);
      stepsByOrder.set(step.workOrderId, list);
    }
    const cards = rows.map((row) => cardOf(row, stepsByOrder.get(row.id) ?? [], sales));
    return json({ board: productionBoardView(cards) }, 200);
  });
}

export async function productionOptions(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true }, async () => {
    const [sales, materials] = await Promise.all([readSalesIndex(env), listMaterials(env)]);
    const productIds = new Set<string>();
    for (const order of sales.orders) {
      if (order.state !== "sale") continue;
      for (const line of order.lines) productIds.add(line.productId);
    }
    const [catalog, bom] = await Promise.all([
      readProducts(env, [...productIds]),
      readBomLines(env, [...productIds]),
    ]);
    const materialNames = new Map(materials.map((material) => [material.id, material]));

    const salesOrders: SalesOrderOption[] = [];
    for (const order of sales.orders) {
      if (order.state !== "sale") continue;
      const lines = order.lines
        .filter((line) => {
          if (line.productGroup === "single_film_pouch") return false;
          if (line.productGroup === "laminated_pouch" && line.route === null) return false;
          const product = catalog.get(line.productId);
          if (product === undefined || !product.hasBom) return false;
          return (bom.get(line.productId) ?? []).length > 0;
        })
        .map((line) => ({
          id: line.id,
          productId: line.productId,
          productName: line.productName,
          productGroup: line.productGroup,
          quantity: line.quantity,
          unit: productUnit(line.productGroup),
          route: line.route,
        }));
      if (lines.length === 0) continue;
      salesOrders.push({
        id: order.id,
        code: order.code,
        customerName: order.customer.name,
        lines,
      });
    }

    const stockProducts: StockProductOption[] = [];
    for (const product of catalog.values()) {
      if (product.productGroup !== "tui_ngcs" || !product.hasBom) continue;
      const lines = bom.get(product.id) ?? [];
      if (lines.length === 0) continue;
      stockProducts.push({
        id: product.id,
        name: product.name,
        productGroup: product.productGroup,
        unit: productUnit(product.productGroup),
        bomLines: lines.map((line) => {
          const material = materialNames.get(line.materialId);
          return {
            materialId: line.materialId,
            name: material?.name ?? line.materialId,
            unit: material?.unit ?? "kg",
            quantity: toQuantity(line.quantityMicros),
          };
        }),
      });
    }

    const materialOptions: MaterialOption[] = materials
      .filter((material) => material.active && material.group !== "scrap")
      .map((material) => ({
        id: material.id,
        name: material.name,
        unit: material.unit ?? "kg",
        group: material.group,
        kind: material.kind,
      }));

    return json(
      { options: productionOptionsView({ salesOrders, stockProducts, materials: materialOptions }) },
      200,
    );
  });
}

export function planFor(
  product: CatalogProduct | undefined,
  origin: WorkOrderOrigin,
  route: string | null,
) {
  if (product === undefined) return [];
  return stepPlan({
    origin,
    productGroup: product.productGroup,
    route,
    closure: product.spec.closure,
    handleType: product.spec.handleType,
    hasTag: product.hasTag,
  });
}
