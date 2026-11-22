export type Stage = "laminate" | "cut" | "accessories";

export type StageCard = {
  id: string;
  orderCode: string;
  stage: Stage;
  productName: string;
  customerName: string | null;
  quantity: number;
  unit: string;
  outputQuantity: number;
  targetQuantity: number | null;
  done: boolean;
  priority: boolean;
  paused: boolean;
  pauseReason: string | null;
  awaitingSettlement: boolean;
  createdAt: string;
};

export type StageColumn = {
  stage: Stage;
  waiting: StageCard[];
  doing: StageCard[];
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

export type WorkOrderStageView = {
  id: string;
  stage: Stage;
  sequence: number;
  outputQuantity: number;
  targetQuantity: number | null;
  done: boolean;
  doneAt: string | null;
  scrapKind: string | null;
  scrapQuantity: number | null;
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

export type WorkOrderHistoryView = {
  field: string;
  before: string | null;
  after: string | null;
  reason: string | null;
  at: string;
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
  priority: boolean;
  paused: boolean;
  pauseReason: string | null;
  awaitingSettlement: boolean;
  createdAt: string;
  approvedAt: string | null;
  doneAt: string | null;
  materials: WorkOrderMaterialView[];
  stages: WorkOrderStageView[];
  issues: WorkOrderIssueView[];
  history: WorkOrderHistoryView[];
  allStagesDone: boolean;
  canApprove: boolean;
  canClose: boolean;
  canCancel: boolean;
};

export type ProductionBoardData = { columns: StageColumn[] };
export type ProductionOptionsData = {
  salesOrders: SalesOrderOption[];
  stockProducts: StockProductOption[];
  materials: MaterialOption[];
};

export type ProductionRights = {
  report: boolean;
  complete: boolean;
  correct: boolean;
  create: boolean;
  cancel: boolean;
  priority: boolean;
  pause: boolean;
};
