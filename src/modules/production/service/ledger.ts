import type { Env } from "../../platform/public.ts";
import {
  recordLineProductionStatement,
  type LineProduction,
} from "../../sales/public.ts";
import {
  applyLineChange,
  lineCounts,
  type LineCountChange,
} from "../model/production.ts";
import { producedMicrosOf } from "./board.ts";
import {
  listLineWorkOrders,
  listStageRows,
  type StageRow,
  type WorkOrderRow,
} from "./store.ts";

export async function lineCountsOf(
  env: Env,
  lineId: string,
): Promise<LineProduction> {
  const orders = await listLineWorkOrders(env, lineId);
  const stages = await listStageRows(
    env,
    orders.map((order) => order.id),
  );
  const byOrder = new Map<string, StageRow[]>();
  for (const stage of stages) {
    const list = byOrder.get(stage.workOrderId) ?? [];
    list.push(stage);
    byOrder.set(stage.workOrderId, list);
  }
  return lineCounts(
    orders.map((order) => ({
      state: order.state,
      producedMicros: producedMicrosOf(order, byOrder.get(order.id) ?? []),
    })),
  );
}

export async function lineLedgerStatements(
  env: Env,
  order: Pick<WorkOrderRow, "salesOrderLineId">,
  change: LineCountChange,
  at: number,
): Promise<D1PreparedStatement[]> {
  const lineId = order.salesOrderLineId;
  if (lineId === null) return [];
  const counts = applyLineChange(await lineCountsOf(env, lineId), change);
  return [recordLineProductionStatement(env, { lineId, counts, at })];
}
