import type { Env } from "../../platform/public.ts";
import {
  STOCK_WAREHOUSES,
  member,
  readStockLedgerRows,
  readSupplyCodes,
  toQuantity,
  type StockLedgerRecord,
  type StockWarehouse,
} from "../../supply/public.ts";
import { InventoryError } from "../model/inventory.ts";
import { identityOf, loadItemCatalog, resolveItem } from "./items.ts";
import { json, withSession } from "./session.ts";

function parseWarehouse(value: string | null): StockWarehouse {
  if (!member(STOCK_WAREHOUSES, value)) {
    throw new InventoryError("invalid_warehouse", `${String(value)} is not a stock warehouse`);
  }
  return value;
}

function parseInstant(value: string | null): Date | null {
  if (value === null || value.trim() === "") return null;
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) throw new InventoryError("invalid_window", `${value} is not an instant`);
  return at;
}

async function referenceCodes(env: Env, rows: readonly StockLedgerRecord[]): Promise<Map<string, string>> {
  const receiptIds: string[] = [];
  const printJobIds: string[] = [];
  const adjustmentIds: string[] = [];
  const outputIds: string[] = [];
  for (const row of rows) {
    if (row.referenceType === "receipt") receiptIds.push(row.referenceId);
    if (row.referenceType === "print_job") printJobIds.push(row.referenceId);
    if (row.referenceType === "adjustment") adjustmentIds.push(row.referenceId);
    if (row.referenceType === "blowing_output") outputIds.push(row.referenceId);
  }
  const codes = await readSupplyCodes(env, [...new Set(receiptIds)], [...new Set(printJobIds)]);
  const uniqueAdjustments = [...new Set(adjustmentIds)];
  if (uniqueAdjustments.length > 0) {
    const marks = uniqueAdjustments.map(() => "?").join(",");
    const result = await env.DB.prepare(`select id, code from stock_adjustment where id in (${marks})`)
      .bind(...uniqueAdjustments)
      .all<{ id: string; code: string }>();
    for (const row of result.results ?? []) codes.set(`adjustment:${row.id}`, row.code);
  }
  const uniqueOutputs = [...new Set(outputIds)];
  if (uniqueOutputs.length > 0) {
    const marks = uniqueOutputs.map(() => "?").join(",");
    const result = await env.DB.prepare(`select id, code from blowing_output where id in (${marks})`)
      .bind(...uniqueOutputs)
      .all<{ id: string; code: string }>();
    for (const row of result.results ?? []) codes.set(`blowing_output:${row.id}`, row.code);
  }
  return codes;
}

export async function stockCard(env: Env, request: Request, itemId: string): Promise<Response> {
  return withSession(env, request, { screen: true }, async () => {
    const url = new URL(request.url);
    const warehouse = parseWarehouse(url.searchParams.get("warehouse"));
    const from = parseInstant(url.searchParams.get("from"));
    const to = parseInstant(url.searchParams.get("to"));

    const catalog = await loadItemCatalog(env);
    const item = resolveItem(catalog, itemId, { allowPair: true });
    const history = await readStockLedgerRows(env, {
      materialId: item.materialId,
      productId: item.productId,
      warehouse,
      from: null,
      to: null,
    });
    const codes = await referenceCodes(env, history);

    let running = 0;
    const balances = history.map((row) => {
      running += row.quantityMicros;
      return { row, running };
    });
    const rows = balances
      .filter(({ row }) => (from === null || row.createdAt >= from) && (to === null || row.createdAt < to))
      .reverse()
      .map(({ row, running: balance }) => ({
        createdAt: row.createdAt.toISOString(),
        move: row.move,
        referenceCode: codes.get(`${row.referenceType}:${row.referenceId}`) ?? row.referenceId,
        quantity: toQuantity(row.quantityMicros),
        runningBalance: toQuantity(balance),
      }));

    const latest = history.length === 0 ? null : (history[history.length - 1]?.unit ?? null);
    const identity = identityOf(catalog, item.materialId, item.productId, warehouse, latest);
    const material = item.materialId === null ? undefined : catalog.materials.get(item.materialId);
    const product = item.productId === null ? undefined : catalog.products.get(item.productId);
    const active = (material?.active ?? true) && (product?.active ?? true);

    return json(
      {
        item: {
          id: identity.id,
          name: identity.name === "" ? identity.id : identity.name,
          unit: identity.unit,
          group: identity.group,
          active,
        },
        warehouse,
        from: from === null ? null : from.toISOString(),
        to: to === null ? null : to.toISOString(),
        rows,
      },
      200,
    );
  });
}
