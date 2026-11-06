import type { Actor, Env } from "../../platform/public.ts";
import { recordChange } from "../../platform/public.ts";
import {
  isCompleted,
  isLineFull,
  isPrinted,
  isSingleRoute,
  isStaleDraft,
  lineGoods,
  lineLedger,
  needsBrand,
  orderPrintType,
  orderTotal,
  requiredDeposit,
  settlementTotal,
  toolTotal,
  VAT_RATE,
  type OrderLineView,
  type OrderState,
  type OrderType,
  type OrderView,
  type ProductGroup,
  type PrintType,
  type Route,
} from "../model/order.ts";

export type StoredOrder = {
  id: string;
  code: string;
  customerId: string;
  brand: string | null;
  paymentMode: "prepaid" | "postpaid";
  vatRate: number;
  orderType: OrderType | null;
  designFileKey: string | null;
  state: OrderState;
  createdAt: Date;
  sentAt: Date | null;
  firstSentAt: Date | null;
  purchaseNoted: boolean;
  cylinderQuantity: number;
  cylinderUnitPrice: number;
  plateFee: number;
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
  unitPrice: number | null;
  deliveryDate: string | null;
  specJson: string;
  bomVersion: number | null;
};

function viewLine(line: StoredLine, locks: Map<string, number>, products: Map<string, string>): OrderLineView {
  const locked = locks.get(line.id) ?? null;
  const ledger = lineLedger(line.quantity, { received: [], produced: [], delivered: [] }, locked);
  return {
    id: line.id,
    productId: line.productId,
    productCode: products.get(line.productId) ?? "",
    productName: line.productName,
    productGroup: line.productGroup,
    printType: line.printType,
    route: line.route,
    quantity: line.quantity,
    unitPrice: line.unitPrice,
    deliveryDate: line.deliveryDate,
    bomVersion: line.bomVersion,
    locked,
    ledger,
    lineFull: isLineFull(ledger),
  };
}

export function buildOrderView(
  order: StoredOrder,
  customer: { id: string; code: string; name: string },
  salesperson: string | null,
  lines: StoredLine[],
  locks: Map<string, number>,
  products: Map<string, string>,
  now: Date,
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
  const goods = priced.reduce((sum, line) => sum + lineGoods(line.quantity, line.unitPrice), 0);
  const total = orderTotal(goods, toolAmount);
  const settled = settlementTotal(
    lines.map((line) => ({ quantity: locks.get(line.id) ?? line.quantity, unitPrice: line.unitPrice ?? 0 })),
    toolAmount,
  );
  const lockedAny = lines.some((line) => locks.has(line.id));
  const amountToCollect = lockedAny ? settled : total;
  const orderPaid = 0;
  const receivable = order.state === "sale" && order.paymentMode === "prepaid" ? Math.max(0, amountToCollect - orderPaid) : 0;
  const views: OrderLineView[] = lines.map((line) => viewLine(line, locks, products));
  const allFull = views.length > 0 && views.every((line) => line.lineFull);
  return {
    id: order.id,
    code: order.code,
    customer,
    salesperson,
    brand: order.brand,
    paymentMode: order.paymentMode,
    vatRate: order.vatRate,
    orderType: order.orderType,
    designFileKey: order.designFileKey,
    state: order.state,
    createdAt: order.createdAt.toISOString(),
    sentAt: order.sentAt?.toISOString() ?? null,
    firstSentAt: order.firstSentAt?.toISOString() ?? null,
    purchaseNoted: order.purchaseNoted,
    tool,
    lines: views,
    goods,
    toolAmount,
    orderTotal: total,
    settlementTotal: settled,
    amountToCollect,
    orderPaid,
    orderReceivable: receivable,
    requiredDeposit: requiredDeposit(orderPrintType(routed), goods, toolAmount),
    missingPrice: lines.some((line) => line.unitPrice === null),
    singleRoute: lines.length === 0 || isSingleRoute(routed),
    needsBrand: needsBrand(routed),
    printed: isPrinted(routed),
    full: allFull,
    completed: isCompleted(allFull, receivable),
    stale: isStaleDraft(order.state, order.firstSentAt, !lines.some((line) => line.unitPrice === null), now),
  };
}

export function vatRate(): number {
  return VAT_RATE;
}

export function recordFields(
  env: Env,
  actor: Actor,
  entity: string,
  entityId: string,
  changes: { field: string; before: string | null; after: string | null }[],
  reason?: string | null,
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity,
        entityId,
        field: change.field,
        before: change.before,
        after: change.after,
        ...(reason === undefined || reason === null || reason === "" ? {} : { reason }),
      }),
    ),
  );
}
