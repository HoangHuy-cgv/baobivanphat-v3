import type { Env } from "../../platform/public.ts";
import { listMaterials, listProducts, readBomLines, type CatalogProduct } from "../../catalog/public.ts";
import { gate2Refusal, listOrderViews, type OrderView } from "../../sales/public.ts";
import { toQuantity } from "../../supply/public.ts";
import {
  accessoryTargetMicros,
  productUnit,
  stagePlan,
  stepPlan,
  type Stage,
  type WorkOrderOrigin,
} from "../model/production.ts";
import { json, withSession } from "./session.ts";
import { listFlagRows, listStageRows, listWorkOrderRows, type FlagRow, type StageRow, type WorkOrderRow } from "./store.ts";
import { productionBoardView, productionOptionsView } from "./views.ts";
import type {
  MaterialOption,
  SalesOrderOption,
  StageCard,
  StageColumn,
  StockProductOption,
} from "../views/types.ts";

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

export function stageOf(stages: readonly StageRow[], stage: Stage): StageRow | undefined {
  return stages.find((entry) => entry.stage === stage);
}

export function producedMicrosOf(order: WorkOrderRow, stages: readonly StageRow[]): number {
  const terminal = order.productGroup === "laminated_roll" ? "laminate" : "cut";
  return stageOf(stages, terminal)?.outputMicros ?? 0;
}

export function stageTargetMicros(
  order: WorkOrderRow,
  stages: readonly StageRow[],
  stage: Stage,
): number | null {
  if (stage !== "accessories") return null;
  return accessoryTargetMicros(
    order.quantityMicros,
    stageOf(stages, "cut")?.outputMicros ?? null,
  );
}

export function settlementBlocked(order: WorkOrderRow, sales: SalesIndex): boolean {
  if (order.salesOrderId === null) return false;
  const salesOrder = sales.byOrderId.get(order.salesOrderId);
  if (salesOrder === undefined) return true;
  return gate2Refusal(salesOrder.paymentMode, salesOrder.orderReceivable) === "gate2_receivable_unpaid";
}

const NOT_CLOSED = new Set(["ready", "in_progress"]);

function stageCardsOf(
  order: WorkOrderRow,
  stages: readonly StageRow[],
  flag: FlagRow,
  sales: SalesIndex,
): StageCard[] {
  const unit = productUnit(order.productGroup);
  const salesOrder = order.salesOrderId === null ? null : (sales.byOrderId.get(order.salesOrderId) ?? null);
  const unitOf = (value: number): number => toQuantity(value);
  return stages.map((stage) => {
      const done = stage.doneAt !== null;
      const blocked = stage.stage === "accessories" && !done && settlementBlocked(order, sales);
      return {
        id: order.id,
        orderCode: order.code,
        stage: stage.stage,
        productName: order.productName,
        customerName: salesOrder?.customer.name ?? null,
        quantity: unitOf(order.quantityMicros),
        unit,
        outputQuantity: unitOf(stage.outputMicros),
        targetQuantity:
          stage.stage === "accessories"
            ? unitOf(stageTargetMicros(order, stages, stage.stage) ?? 0)
            : null,
        done,
        priority: flag.priority,
        paused: flag.pausedAt !== null,
        pauseReason: flag.pauseReason,
        awaitingSettlement: blocked,
        createdAt: order.createdAt.toISOString(),
      };
    });
}

function rowOf(card: StageCard): "waiting" | "doing" {
  if (card.paused) return "waiting";
  if (card.done) return "doing";
  if (card.awaitingSettlement) return "waiting";
  return card.outputQuantity > 0 ? "doing" : "waiting";
}

function orderCards(left: StageCard, right: StageCard): number {
  if (left.done !== right.done) return left.done ? 1 : -1;
  if (left.priority !== right.priority) return left.priority ? -1 : 1;
  if (left.createdAt !== right.createdAt) return left.createdAt < right.createdAt ? -1 : 1;
  return left.orderCode.localeCompare(right.orderCode);
}

function columnsOf(cards: readonly StageCard[]): StageColumn[] {
  const stages: Stage[] = ["laminate", "cut", "accessories"];
  return stages.map((stage) => {
    const own = cards.filter((card) => card.stage === stage).sort(orderCards);
    return {
      stage,
      waiting: own.filter((card) => rowOf(card) === "waiting"),
      doing: own.filter((card) => rowOf(card) === "doing"),
    };
  });
}

export async function productionBoard(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true }, async () => {
    const rows = await listWorkOrderRows(env);
    const live = rows.filter((row) => NOT_CLOSED.has(row.state));
    const ids = live.map((row) => row.id);
    const [stages, flags, sales] = await Promise.all([
      listStageRows(env, ids),
      listFlagRows(env, ids),
      readSalesIndex(env),
    ]);
    const stagesByOrder = new Map<string, StageRow[]>();
    for (const stage of stages) {
      const list = stagesByOrder.get(stage.workOrderId) ?? [];
      list.push(stage);
      stagesByOrder.set(stage.workOrderId, list);
    }
    const flagsByOrder = new Map(flags.map((flag) => [flag.workOrderId, flag]));
    const cards: StageCard[] = [];
    for (const row of live) {
      const flag = flagsByOrder.get(row.id);
      if (flag === undefined) continue;
      cards.push(...stageCardsOf(row, stagesByOrder.get(row.id) ?? [], flag, sales));
    }
    return json({ board: productionBoardView(columnsOf(cards)) }, 200);
  });
}

export async function productionOptions(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true }, async () => {
    const [sales, materials, catalogList] = await Promise.all([
      readSalesIndex(env),
      listMaterials(env),
      listProducts(env),
    ]);
    const catalog = new Map(catalogList.map((product) => [product.id, product]));
    const bom = await readBomLines(
      env,
      catalogList.map((product) => product.id),
    );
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
  return stagePlan(
    stepPlan({
      origin,
      productGroup: product.productGroup,
      route,
      closure: product.spec.closure,
      handleType: product.spec.handleType,
      hasTag: product.hasTag,
    }),
  );
}
