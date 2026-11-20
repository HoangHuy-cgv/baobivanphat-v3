import {
  count,
  flag,
  listOf,
  maybe,
  nullable,
  obj,
  oneOf,
  text,
} from "../../platform/public.ts";
import type { ChangeRecord } from "../../platform/public.ts";
import {
  LIVE_CHILD_KINDS,
  ORDER_STATES,
  ORDER_TYPES,
  PAYMENT_MODES,
  PRINT_TYPES,
  PRODUCT_GROUPS,
  ROUTES,
  type OrderLineView,
  type OrderView,
  type PaymentMode,
  type PrintType,
  type ProductGroup,
} from "../model/order.ts";
import {
  QUOTATION_STATES,
  type QuotationLineView,
  type QuotationView,
} from "../model/quotation.ts";

export type OptionCustomer = {
  id: string;
  code: string;
  name: string;
  paymentMode: PaymentMode;
  brands: string[];
  discountRateBps: number;
};

export type OptionProduct = {
  id: string;
  code: string;
  name: string;
  productGroup: ProductGroup;
  printType: PrintType;
  sellingPrice: number | null;
  customerId: string | null;
  pendingPlateFee: number;
  hasBom: boolean;
  hasTag: boolean;
};

export const decodeChangeRecord = obj<ChangeRecord>({
  actorId: text,
  actorName: nullable(text),
  field: text,
  before: nullable(text),
  after: nullable(text),
  reason: maybe(nullable(text)),
  at: count,
});

const decodeLedger = obj<OrderLineView["ledger"]>({
  ordered: count,
  received: count,
  produced: count,
  delivered: count,
  settled: count,
  remaining: count,
});

const decodeOrderLineView = obj<OrderLineView>({
  id: text,
  productId: text,
  productCode: text,
  productName: text,
  productGroup: oneOf(PRODUCT_GROUPS),
  printType: oneOf(PRINT_TYPES),
  route: nullable(oneOf(ROUTES)),
  quantity: count,
  quantityMicros: count,
  unitPrice: nullable(count),
  lineAmount: count,
  deliveryDate: nullable(text),
  designFileKey: (value) => (value === undefined ? null : nullable(text)(value)),
  bomVersion: nullable(count),
  ledger: decodeLedger,
  lineFull: flag,
});

const decodeOrderView = obj<OrderView>({
  id: text,
  code: text,
  quotationId: nullable(text),
  quotationCode: nullable(text),
  customer: obj({
    id: text,
    code: text,
    name: text,
  }),
  salesperson: nullable(text),
  brand: nullable(text),
  paymentMode: oneOf(PAYMENT_MODES),
  vatRate: count,
  productGroup: nullable(oneOf(PRODUCT_GROUPS)),
  printType: nullable(oneOf(PRINT_TYPES)),
  route: nullable(oneOf(ROUTES)),
  orderType: nullable(oneOf(ORDER_TYPES)),
  designFileKey: nullable(text),
  state: oneOf(ORDER_STATES),
  createdAt: text,
  hasLiveChildren: flag,
  invoiced: flag,
  note: nullable(text),
  hasPendingPlateFee: flag,
  tool: obj({
    cylinderQuantity: count,
    cylinderUnitPrice: count,
    plateFee: count,
  }),
  lines: listOf(decodeOrderLineView),
  goods: count,
  subtotal: maybe(count),
  discountRate: maybe(count),
  discountRateBps: maybe(count),
  discountAmount: maybe(count),
  toolAmount: count,
  orderTotal: count,
  settlementTotal: count,
  amountToCollect: count,
  orderPaid: count,
  orderReceivable: count,
  refundDue: count,
  requiredDeposit: nullable(count),
  missingPrice: flag,
  singleRoute: flag,
  needsBrand: flag,
  printed: flag,
  full: flag,
  completed: flag,
});

export const decodeOrdersBody = obj<{ orders: OrderView[] }>({
  orders: listOf(decodeOrderView),
});

export const decodeOptionsBody = obj<{ customers: OptionCustomer[]; products: OptionProduct[] }>({
  customers: listOf(
    obj({
      id: text,
      code: text,
      name: text,
      paymentMode: oneOf(PAYMENT_MODES),
      brands: listOf(text),
      discountRateBps: count,
    }),
  ),
  products: listOf(
    obj({
      id: text,
      code: text,
      name: text,
      productGroup: oneOf(PRODUCT_GROUPS),
      printType: oneOf(PRINT_TYPES),
      sellingPrice: nullable(count),
      customerId: nullable(text),
      pendingPlateFee: count,
      hasBom: flag,
      hasTag: flag,
    }),
  ),
});

type OrderHistoryBody = {
  history: ChangeRecord[];
  lines: { lineId: string; history: ChangeRecord[] }[];
};

export const decodeOrderHistory = obj<OrderHistoryBody>({
  history: listOf(decodeChangeRecord),
  lines: listOf(
    obj({
      lineId: text,
      history: listOf(decodeChangeRecord),
    }),
  ),
});

export type OrderVoucherRow = {
  id: string;
  lineId: string;
  code: string;
  state: "draft" | "posted" | "cancel";
  account: string;
  amount: number;
  allocatedAmount: number;
  createdBy: string;
  note: string | null;
  createdAt: string;
};

type UnallocatedAdvanceRow = {
  id: string;
  code: string;
  account: string;
  amount: number;
  unallocatedAmount: number;
  note: string | null;
  createdAt: string;
};

export type OrderWorkspaceBody = {
  order: OrderView;
  vouchers: OrderVoucherRow[];
  unallocatedReceipts: UnallocatedAdvanceRow[];
  nextStep: string;
  permissions: {
    employeeId: string;
    canRecordReceipt: boolean;
    canApproveReceipt: boolean;
    canUnlinkAllocation: boolean;
    canAllocateAdvance: boolean;
    canSelectRoute: boolean;
    canToggleInvoiced: boolean;
    canConfirm: boolean;
  };
};

export const decodeOrderWorkspace = obj<OrderWorkspaceBody>({
  order: decodeOrderView,
  vouchers: listOf(
    obj({
      id: text,
      lineId: text,
      code: text,
      state: oneOf(["draft", "posted", "cancel"] as const),
      account: text,
      amount: count,
      allocatedAmount: count,
      createdBy: text,
      note: nullable(text),
      createdAt: text,
    }),
  ),
  unallocatedReceipts: listOf(
    obj({
      id: text,
      code: text,
      account: text,
      amount: count,
      unallocatedAmount: count,
      note: nullable(text),
      createdAt: text,
    }),
  ),
  nextStep: text,
  permissions: obj({
    employeeId: text,
    canRecordReceipt: flag,
    canApproveReceipt: flag,
    canUnlinkAllocation: flag,
    canAllocateAdvance: flag,
    canSelectRoute: flag,
    canToggleInvoiced: flag,
    canConfirm: flag,
  }),
});

type ReplyChild = { kind: string; id: string | null; code: string | null };

const decodeReplyChild = obj<ReplyChild>({
  kind: oneOf(LIVE_CHILD_KINDS),
  id: nullable(text),
  code: nullable(text),
});

const decodeRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const decodeQuotationLineView = obj<QuotationLineView>({
  id: text,
  productId: nullable(text),
  productName: text,
  quantityMicros: count,
  quantity: count,
  moqMicros: nullable(count),
  moq: nullable(count),
  unitPrice: nullable(count),
  spec: decodeRecord,
  convertedProductId: nullable(text),
});

const decodeQuotationView = obj<QuotationView>({
  id: text,
  code: text,
  customer: obj({
    id: text,
    code: text,
    name: text,
    paymentMode: oneOf(PAYMENT_MODES),
  }),
  salesperson: nullable(text),
  brand: nullable(text),
  productGroup: oneOf(PRODUCT_GROUPS),
  printType: oneOf(PRINT_TYPES),
  hasCylinder: nullable(flag),
  colorCount: nullable(count),
  cylinderQuantity: count,
  cylinderUnitPrice: count,
  plateFee: count,
  toolAmount: count,
  designFileKey: nullable(text),
  note: nullable(text),
  state: oneOf(QUOTATION_STATES),
  effectiveState: oneOf(QUOTATION_STATES),
  rejectionReason: nullable(text),
  pricedAt: nullable(text),
  expiresAt: nullable(text),
  convertedOrderId: nullable(text),
  convertedOrderCode: nullable(text),
  createdAt: text,
  lines: listOf(decodeQuotationLineView),
});

export const decodeQuotationsBody = obj<{ quotations: QuotationView[] }>({
  quotations: listOf(decodeQuotationView),
});

export type ActionReply = {
  error?: string;
  order?: OrderView | null;
  quotation?: QuotationView | null;
  orderId?: string;
  orderCode?: string;
  children?: ReplyChild[];
};

export const decodeActionReply = obj<ActionReply>({
  error: maybe(text),
  order: maybe(nullable(decodeOrderView)),
  quotation: maybe(nullable(decodeQuotationView)),
  orderId: maybe(text),
  orderCode: maybe(text),
  children: maybe(listOf(decodeReplyChild)),
});
