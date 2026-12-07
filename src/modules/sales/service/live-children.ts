import { chunkIds, type Env } from "../../platform/public.ts";
import { liveSupplyChildren } from "../../supply/public.ts";
import type { LiveChild } from "../model/order.ts";

type ChildRow = {
  salesOrderId: string;
  id: string;
  code: string;
  at: number;
};

async function liveWorkOrdersForSalesOrders(
  env: Env,
  salesOrderIds: readonly string[],
): Promise<Map<string, LiveChild[]>> {
  const children = new Map<string, LiveChild[]>();
  if (salesOrderIds.length === 0) return children;
  for (const chunk of chunkIds([...new Set(salesOrderIds)])) {
    const marks = chunk.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "select sales_order_id as salesOrderId, id, code, created_at * 1000 as at from work_order " +
        `where sales_order_id in (${marks}) and state in ('draft', 'ready', 'in_progress')`,
    )
      .bind(...chunk)
      .all<ChildRow>();
    for (const row of result.results ?? []) {
      const list = children.get(row.salesOrderId) ?? [];
      list.push({ kind: "work_order", id: row.id, code: row.code, at: Number(row.at) });
      children.set(row.salesOrderId, list);
    }
  }
  return children;
}

async function liveDeliveriesForSalesOrders(
  env: Env,
  salesOrderIds: readonly string[],
): Promise<Map<string, LiveChild[]>> {
  const children = new Map<string, LiveChild[]>();
  if (salesOrderIds.length === 0) return children;
  for (const chunk of chunkIds([...new Set(salesOrderIds)])) {
    const marks = chunk.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "select sales_order_id as salesOrderId, id, code, created_at * 1000 as at from delivery " +
        `where sales_order_id in (${marks}) and state in ('delivery_draft', 'delivery_done')`,
    )
      .bind(...chunk)
      .all<ChildRow>();
    for (const row of result.results ?? []) {
      const list = children.get(row.salesOrderId) ?? [];
      list.push({ kind: "delivery", id: row.id, code: row.code, at: Number(row.at) });
      children.set(row.salesOrderId, list);
    }
  }
  return children;
}

/**
 * Live children of each sale order, newest-first: supply documents, the `work_order` rows in
 * `draft`, `ready`, or `in_progress`, and the `delivery` rows in `delivery_draft` or
 * `delivery_done`. `sales` reads the work order table directly because `production` depends on
 * `sales` and publishes no `public.ts`, so an import would close a cycle.
 */
export async function liveChildrenForSalesOrders(
  env: Env,
  salesOrderIds: readonly string[],
): Promise<Map<string, LiveChild[]>> {
  const children = new Map<string, LiveChild[]>();
  if (salesOrderIds.length === 0) return children;
  const [supply, workOrders, deliveries] = await Promise.all([
    liveSupplyChildren(env, salesOrderIds),
    liveWorkOrdersForSalesOrders(env, salesOrderIds),
    liveDeliveriesForSalesOrders(env, salesOrderIds),
  ]);
  const push = (salesOrderId: string, list: readonly LiveChild[]) => {
    const merged = children.get(salesOrderId) ?? [];
    merged.push(...list);
    children.set(salesOrderId, merged);
  };
  for (const [salesOrderId, list] of supply) push(salesOrderId, list);
  for (const [salesOrderId, list] of workOrders) push(salesOrderId, list);
  for (const [salesOrderId, list] of deliveries) push(salesOrderId, list);
  for (const list of children.values()) list.sort((left, right) => right.at - left.at);
  return children;
}
