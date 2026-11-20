import { toQuantity } from "../../supply/public.ts";
import { allStepsDone, productUnit, type WorkOrderState } from "../model/production.ts";
import type { ProductionContext } from "./context.ts";
import type { ScrapRow, StepRow } from "./store.ts";

export type WorkOrderCard = {
  id: string;
  code: string;
  state: WorkOrderState;
  origin: string;
  productName: string;
  productGroup: string;
  customerName: string | null;
  quantity: number;
  unit: string;
  producedQuantity: number;
  stepsDone: number;
  stepsTotal: number;
  createdAt: string;
  wasteWarning: boolean;
};

export type SalesOrderOption = {
  id: string;
  code: string;
  customerName: string;
  lines: {
    id: string;
    productId: string;
    productName: string;
    productGroup: string;
    quantity: number;
    unit: string;
    route: string | null;
  }[];
};

export type StockProductOption = {
  id: string;
  name: string;
  productGroup: string;
  unit: string;
  bomLines: { materialId: string; name: string; unit: string; quantity: number }[];
};

export type MaterialOption = {
  id: string;
  name: string;
  unit: string;
  group: string | null;
  kind: string | null;
};

export type WorkOrderMaterialView = {
  id: string;
  materialId: string;
  name: string;
  unit: string;
  plannedQuantity: number;
  issuedQuantity: number;
  returnedQuantity: number;
};

export type WorkOrderStepView = {
  id: string;
  step: string;
  machine: string | null;
  state: string;
  goodQuantity: number;
  scrapRecorded: boolean;
  wasteWarning: boolean;
  reportedAt: string | null;
  scraps: { kind: string; quantity: number }[];
};

export type WorkOrderIssueView = {
  id: string;
  kind: string;
  name: string;
  unit: string;
  quantity: number;
  note: string | null;
  createdAt: string;
};

export function productionBoardView(orders: WorkOrderCard[]) {
  return {
    orders,
  };
}

export function productionOptionsView(options: {
  salesOrders: SalesOrderOption[];
  stockProducts: StockProductOption[];
  materials: MaterialOption[];
}) {
  return {
    salesOrders: options.salesOrders,
    stockProducts: options.stockProducts,
    materials: options.materials,
  };
}

function scrapViews(step: StepRow, scraps: readonly ScrapRow[]): { kind: string; quantity: number }[] {
  return scraps
    .filter((scrap) => scrap.stepId === step.id)
    .map((scrap) => ({ kind: scrap.kind, quantity: toQuantity(scrap.quantityMicros) }));
}

export function workOrderView(
  context: ProductionContext,
  extras: {
    salesOrderCode: string | null;
    customerName: string | null;
    reworkOfCode: string | null;
  },
) {
  const { order, materials, issues, steps, scraps } = context;
  const names = context.catalogMaterials;
  const unit = productUnit(order.productGroup);
  const done = allStepsDone(steps);
  const issuedOf = (line: (typeof materials)[number], kind: "issue" | "issue_return"): number =>
    issues
      .filter(
        (issue) =>
          issue.materialId === line.materialId &&
          (issue.productId ?? null) === (line.productId ?? null) &&
          issue.kind === kind,
      )
      .reduce((total, issue) => total + issue.quantityMicros, 0);
  const materialRows: WorkOrderMaterialView[] = materials.map((line) => ({
    id: line.id,
    materialId: line.materialId,
    name: names.get(line.materialId)?.name ?? line.materialId,
    unit: line.unit,
    plannedQuantity: toQuantity(line.quantityMicros),
    issuedQuantity: toQuantity(issuedOf(line, "issue")),
    returnedQuantity: toQuantity(Math.abs(issuedOf(line, "issue_return"))),
  }));
  const stepRows: WorkOrderStepView[] = steps.map((step) => ({
    id: step.id,
    step: step.step,
    machine: step.machine,
    state: step.state,
    goodQuantity: toQuantity(step.goodMicros),
    scrapRecorded: step.scrapRecorded,
    wasteWarning: step.wasteWarning,
    reportedAt: step.reportedAt === null ? null : step.reportedAt.toISOString(),
    scraps: scrapViews(step, scraps),
  }));
  const issueRows: WorkOrderIssueView[] = issues.map((issue) => ({
    id: issue.id,
    kind: issue.kind,
    name: names.get(issue.materialId)?.name ?? issue.materialId,
    unit: issue.unit,
    quantity: toQuantity(issue.quantityMicros),
    note: issue.note,
    createdAt: issue.createdAt.toISOString(),
  }));
  return {
    id: order.id,
    code: order.code,
    state: order.state,
    origin: order.origin,
    productId: order.productId,
    productName: order.productName,
    salesOrderLineId: order.salesOrderLineId,
    productGroup: order.productGroup,
    printType: order.printType,
    route: order.route,
    note: order.note,
    unit,
    quantity: toQuantity(order.quantityMicros),
    producedQuantity: toQuantity(
      steps.find((step) => step.step === (order.productGroup === "laminated_roll" ? "laminate" : "cut"))?.goodMicros ??
        0,
    ),
    salesOrderCode: extras.salesOrderCode,
    customerName: extras.customerName,
    reworkOfCode: extras.reworkOfCode,
    createdAt: order.createdAt.toISOString(),
    approvedAt: order.approvedAt === null ? null : order.approvedAt.toISOString(),
    doneAt: order.doneAt === null ? null : order.doneAt.toISOString(),
    materials: materialRows,
    steps: stepRows,
    issues: issueRows,
    allStepsDone: done,
    canApprove: order.state === "draft",
    canClose: (order.state === "ready" || order.state === "in_progress") && done,
    canCancel:
      order.state === "draft" ||
      (order.state === "ready" && steps.every((step) => step.state === "open")),
  };
}
