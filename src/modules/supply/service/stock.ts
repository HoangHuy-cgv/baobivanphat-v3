import type { Env } from "../../platform/public.ts";
import { SupplyError, type StockMove, type StockUnit } from "../model/supply.ts";
import { stockLedgerEntry } from "../schema.ts";
import { dbFor } from "./db.ts";

export type StockMovement = {
  move: StockMove;
  materialId: string | null;
  productId: string | null;
  unit: StockUnit;
  quantityMicros: number;
  referenceType: "receipt" | "print_job";
  referenceId: string;
  referenceLineId: string | null;
};

export async function stockBalanceMicros(
  env: Env,
  materialId: string | null,
  productId: string | null,
): Promise<number> {
  const row = await env.DB.prepare(
    "select coalesce(sum(quantity_micros), 0) as total from stock_ledger_entry where material_id is ? and product_id is ?",
  )
    .bind(materialId, productId)
    .first<{ total: number }>();
  return Number(row?.total ?? 0);
}

function keyOf(movement: Pick<StockMovement, "materialId" | "productId">): string {
  return `${movement.materialId ?? ""}|${movement.productId ?? ""}`;
}

export async function assertStockCovers(env: Env, movements: readonly StockMovement[]): Promise<void> {
  const deltas = new Map<string, { materialId: string | null; productId: string | null; delta: number }>();
  for (const movement of movements) {
    const key = keyOf(movement);
    const entry = deltas.get(key) ?? { materialId: movement.materialId, productId: movement.productId, delta: 0 };
    entry.delta += movement.quantityMicros;
    deltas.set(key, entry);
  }
  for (const entry of deltas.values()) {
    if (entry.delta >= 0) continue;
    const balance = await stockBalanceMicros(env, entry.materialId, entry.productId);
    if (balance + entry.delta < 0) {
      throw new SupplyError("negative_stock", "the movement would drive the stock balance below zero");
    }
  }
}

export async function appendStockMovements(
  env: Env,
  createdBy: string,
  movements: readonly StockMovement[],
  now: Date,
): Promise<void> {
  await assertStockCovers(env, movements);
  const db = dbFor(env);
  for (const movement of movements) {
    await db.insert(stockLedgerEntry).values({
      id: crypto.randomUUID(),
      move: movement.move,
      materialId: movement.materialId,
      productId: movement.productId,
      unit: movement.unit,
      quantityMicros: movement.quantityMicros,
      referenceType: movement.referenceType,
      referenceId: movement.referenceId,
      referenceLineId: movement.referenceLineId,
      createdBy,
      createdAt: now,
    });
  }
}
