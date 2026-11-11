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
  PRINT_TYPES,
  PRODUCT_GROUPS,
  ROUTES,
  type OrderLineView,
  type OrderView,
  type PrintType,
  type ProductGroup,
} from "../model/order.ts";

export type OptionCustomer = { id: string; code: string; name: string };

export type OptionProduct = {
  id: string;
  name: string;
  productGroup: ProductGroup;
  printType: PrintType;
};

export const decodeChangeRecord = obj<ChangeRecord>({
  actorId: text,
  actorName: nullable(text),
  field: text,
  before: nullable(text),
  after: nullable(text),
  at: count,
});

const decodeLedger = obj<OrderLineView["ledger"]>({
  ordered: count,
  received: count,
  produced: count,
  delivered: count,
  remaining: count,
});

export const decodeOrderLineView = obj<OrderLineView>({
  id: text,
  productId: text,
  productCode: text,
  productName: text,
  productGroup: oneOf(PRODUCT_GROUPS),
  printType: oneOf(PRINT_TYPES),
  route: nullable(oneOf(ROUTES)),
  quantity: count,
  unitPrice: nullable(count),
  deliveryDate: nullable(text),
  bomVersion: nullable(count),
  ledger: decodeLedger,
  lineFull: flag,
});

export const decodeOrderView = obj<OrderView>({
  id: text,
  code: text,
  customer: obj({
    id: text,
    code: text,
    name: text,
  }),
  salesperson: nullable(text),
  brand: nullable(text),
  paymentMode: oneOf(["prepaid", "postpaid"] as const),
  vatRate: count,
  orderType: nullable(oneOf(ORDER_TYPES)),
  designFileKey: nullable(text),
  state: oneOf(ORDER_STATES),
  createdAt: text,
  purchaseNoted: flag,
  tool: obj({
    cylinderQuantity: count,
    cylinderUnitPrice: count,
    plateFee: count,
  }),
  lines: listOf(decodeOrderLineView),
  goods: count,
  toolAmount: count,
  orderTotal: count,
  settlementTotal: count,
  amountToCollect: count,
  orderPaid: count,
  orderReceivable: count,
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
    }),
  ),
  products: listOf(
    obj({
      id: text,
      name: text,
      productGroup: oneOf(PRODUCT_GROUPS),
      printType: oneOf(PRINT_TYPES),
    }),
  ),
});

export type OrderHistoryBody = {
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

export type ReplyChild = { kind: string; id: string | null; code: string | null };

const decodeReplyChild = obj<ReplyChild>({
  kind: oneOf(LIVE_CHILD_KINDS),
  id: nullable(text),
  code: nullable(text),
});

export type ActionReply = {
  error?: string;
  order?: OrderView | null;
  children?: ReplyChild[];
};

export const decodeActionReply = obj<ActionReply>({
  error: maybe(text),
  order: maybe(nullable(decodeOrderView)),
  children: maybe(listOf(decodeReplyChild)),
});
