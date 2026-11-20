export type WorkOrderCard = {
  id: string;
  code: string;
  state: "draft" | "ready" | "in_progress" | "done" | "cancel";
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

export type WorkOrderView = {
  id: string;
  code: string;
  state: "draft" | "ready" | "in_progress" | "done" | "cancel";
  origin: string;
  productId: string;
  productName: string;
  salesOrderLineId: string | null;
  productGroup: string;
  printType: string;
  route: string | null;
  note: string | null;
  unit: string;
  quantity: number;
  producedQuantity: number;
  salesOrderCode: string | null;
  customerName: string | null;
  reworkOfCode: string | null;
  createdAt: string;
  approvedAt: string | null;
  doneAt: string | null;
  materials: WorkOrderMaterialView[];
  steps: WorkOrderStepView[];
  issues: WorkOrderIssueView[];
  allStepsDone: boolean;
  canApprove: boolean;
  canClose: boolean;
  canCancel: boolean;
};

export type ProductionBoardData = { orders: WorkOrderCard[] };
export type ProductionOptionsData = {
  salesOrders: SalesOrderOption[];
  stockProducts: StockProductOption[];
  materials: MaterialOption[];
};
