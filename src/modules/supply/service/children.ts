import type { Env } from "../../platform/public.ts";
import { livePrintLinesForSalesOrders } from "./print-jobs.ts";
import { livePurchaseOrdersForSalesOrders } from "./purchase-orders.ts";

export type SupplyChild = {
  kind: "purchase_order" | "print_job_line";
  id: string;
  code: string;
  at: number;
};

export async function liveSupplyChildren(
  env: Env,
  salesOrderIds: readonly string[],
): Promise<Map<string, SupplyChild[]>> {
  const children = new Map<string, SupplyChild[]>();
  if (salesOrderIds.length === 0) return children;
  const [orders, lines] = await Promise.all([
    livePurchaseOrdersForSalesOrders(env, salesOrderIds),
    livePrintLinesForSalesOrders(env, salesOrderIds),
  ]);
  const push = (salesOrderId: string, child: SupplyChild) => {
    const list = children.get(salesOrderId) ?? [];
    list.push(child);
    children.set(salesOrderId, list);
  };
  for (const order of orders) {
    push(order.salesOrderId, {
      kind: "purchase_order",
      id: order.id,
      code: order.code,
      at: order.createdAt.getTime(),
    });
  }
  for (const line of lines) {
    push(line.salesOrderId, {
      kind: "print_job_line",
      id: line.id,
      code: line.code,
      at: line.createdAt.getTime(),
    });
  }
  for (const list of children.values())
    list.sort((left, right) => right.at - left.at);
  return children;
}
