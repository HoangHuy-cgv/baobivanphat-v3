import {
  discountAmountForGoods,
  discountedOrderTotal,
  isCompleted,
  isLineFull,
  isPrinted,
  isSingleRoute,
  lineGoodsFromMicros,
  lineLedger,
  linesGoodsTotal,
  microsToQuantity,
  needsBrand,
  orderPrintType,
  orderProductGroup,
  requiredDeposit,
  toolTotal,
  type OrderLineView,
  type PaymentMode,
  type OrderState,
  type OrderType,
  type OrderView,
  type PrintType,
  type ProductGroup,
  type LiveChild,
  type Route,
} from "../model/order.ts";

export type StoredOrder = {
  id: string;
  code: string;
  quotationId: string | null;
  customerId: string;
  brand: string | null;
  paymentMode: PaymentMode;
  vatRate: number;
  orderType: OrderType | null;
  designFileKey: string | null;
  state: OrderState;
  createdAt: Date;
  liveChildren: LiveChild[];
  invoiced: boolean;
  note: string | null;
  cylinderQuantity: number;
  cylinderUnitPrice: number;
  plateFee: number;
  discountRateBps: number;
  updatedAt: Date;
};

export type StoredLine = {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productGroup: ProductGroup;
  printType: PrintType;
  route: Route | null;
  quantity: number;
  quantityMicros: number;
  unitPrice: number | null;
  deliveryDate: string | null;
  designFileKey: string | null;
  specJson: string;
  bomVersion: number | null;
};

function viewLine(line: StoredLine, products: Map<string, string>): OrderLineView {
  const ordered = microsToQuantity(line.quantityMicros);
  const ledger = lineLedger(ordered, { received: [], produced: [], delivered: [] });
  const lineAmount =
    line.unitPrice === null ? 0 : lineGoodsFromMicros(line.quantityMicros, line.unitPrice);
  return {
    id: line.id,
    productId: line.productId,
    productCode: products.get(line.productId) ?? "",
    productName: line.productName,
    productGroup: line.productGroup,
    printType: line.printType,
    route: line.route,
    quantity: ordered,
    quantityMicros: line.quantityMicros,
    unitPrice: line.unitPrice,
    lineAmount,
    deliveryDate: line.deliveryDate,
    designFileKey: line.designFileKey,
    bomVersion: line.bomVersion,
    ledger,
    lineFull: isLineFull(ledger),
  };
}

export function buildOrderView(
  order: StoredOrder,
  customer: { id: string; code: string; name: string },
  salesperson: string | null,
  lines: StoredLine[],
  products: Map<string, string>,
  options: {
    quotationCode?: string | null;
    orderPaid?: number;
    hasPendingPlateFee?: boolean;
  } = {},
): OrderView {
  const tool = {
    cylinderQuantity: order.cylinderQuantity,
    cylinderUnitPrice: order.cylinderUnitPrice,
    plateFee: order.plateFee,
  };
  const toolAmount = toolTotal(tool);
  const routed = lines.map((line) => ({
    productGroup: line.productGroup,
    printType: line.printType,
    route: line.route,
  }));
  const priced = lines.filter(
    (line): line is StoredLine & { unitPrice: number } => line.unitPrice !== null,
  );
  const goods = linesGoodsTotal(
    priced.map((line) => ({
      quantity: microsToQuantity(line.quantityMicros),
      quantityMicros: line.quantityMicros,
      unitPrice: line.unitPrice,
    })),
  );
  const discountAmount = discountAmountForGoods(goods, order.discountRateBps);
  const total = discountedOrderTotal(goods, toolAmount, discountAmount);
  const views: OrderLineView[] = lines.map((line) => viewLine(line, products));
  const amountToCollect = total;
  const orderPaid = options.orderPaid ?? 0;
  const receivable = order.state === "sale" ? Math.max(0, amountToCollect - orderPaid) : 0;
  const refundDue = order.state === "sale" ? Math.max(0, orderPaid - amountToCollect) : 0;
  const allFull = views.length > 0 && views.every((line) => line.lineFull);
  const group = orderProductGroup(routed);
  const printType = orderPrintType(routed);
  const route =
    group === "laminated_pouch" && lines.length > 0 && isSingleRoute(routed)
      ? (lines[0]?.route ?? null)
      : null;

  return {
    id: order.id,
    code: order.code,
    quotationId: order.quotationId,
    quotationCode: options.quotationCode ?? null,
    customer,
    salesperson,
    brand: order.brand,
    paymentMode: order.paymentMode,
    vatRate: order.vatRate,
    productGroup: group,
    printType,
    route,
    orderType: order.orderType,
    designFileKey: order.designFileKey,
    state: order.state,
    createdAt: order.createdAt.toISOString(),
    hasLiveChildren: order.liveChildren.length > 0,
    invoiced: order.invoiced,
    note: order.note,
    hasPendingPlateFee: options.hasPendingPlateFee ?? false,
    tool,
    lines: views,
    goods,
    subtotal: goods,
    discountRate: order.discountRateBps / 100,
    discountRateBps: order.discountRateBps,
    discountAmount,
    toolAmount,
    orderTotal: total,
    settlementTotal: total,
    amountToCollect,
    orderPaid,
    orderReceivable: receivable,
    refundDue,
    requiredDeposit: requiredDeposit(printType, goods - discountAmount, toolAmount),
    missingPrice: lines.some((line) => line.unitPrice === null),
    singleRoute: lines.length === 0 || isSingleRoute(routed),
    needsBrand: needsBrand(routed),
    printed: isPrinted(routed),
    full: allFull,
    completed: isCompleted(allFull, receivable),
  };
}
