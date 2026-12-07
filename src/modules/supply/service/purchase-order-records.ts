import { and, eq, inArray, isNull } from "drizzle-orm";

import { chunkIds, type Env } from "../../platform/public.ts";
import {
  purchaseOrderAmount,
  purchaseOrderState,
  parsePurchaseLineKind,
  parsePurchaseOrigin,
  parsePurchaseUnit,
  parseReceiptState,
  parseReturnReason,
  parseStockUnit,
} from "../model/supply.ts";
import { purchaseOrder, purchaseOrderLine, receipt, receiptLine } from "../schema.ts";
import { dbFor } from "./db.ts";
import type {
  LineRow,
  OrderRow,
  PurchaseLineRecord,
  PurchaseOrderRecord,
  ReceiptLineRow,
  ReceiptRecord,
  ReceiptRow,
} from "./purchase-order-types.ts";

function toReceipt(row: ReceiptRow, lines: readonly ReceiptLineRow[]): ReceiptRecord {
  return {
    id: row.id,
    code: row.code,
    purchaseOrderId: row.purchaseOrderId,
    state: parseReceiptState(row.state),
    isReturn: row.isReturn,
    returnAgainst: row.returnAgainst,
    returnReason: parseReturnReason(row.returnReason),
    proofPhotoKey: row.proofPhotoKey,
    note: row.note,
    createdBy: row.createdBy,
    postedBy: row.postedBy,
    postedAt: row.postedAt,
    createdAt: row.createdAt,
    lines: lines
      .filter((line) => line.receiptId === row.id)
      .map((line) => ({ id: line.id, purchaseOrderLineId: line.purchaseOrderLineId, quantityMicros: line.quantityMicros })),
  };
}

function assemble(
  order: OrderRow,
  lineRows: readonly LineRow[],
  receipts: readonly ReceiptRecord[],
): PurchaseOrderRecord {
  const posted = receipts.filter((entry) => entry.state === "receipt_done");
  const lines = lineRows
    .filter((line) => line.purchaseOrderId === order.id)
    .sort((left, right) => left.position - right.position)
    .map((line): PurchaseLineRecord => {
      let receivedMicros = 0;
      let returnedMicros = 0;
      for (const entry of posted) {
        for (const item of entry.lines) {
          if (item.purchaseOrderLineId !== line.id) continue;
          if (entry.isReturn) returnedMicros += item.quantityMicros;
          else receivedMicros += item.quantityMicros;
        }
      }
      return {
        id: line.id,
        position: line.position,
        kind: parsePurchaseLineKind(line.kind),
        materialId: line.materialId,
        productId: line.productId,
        salesOrderLineId: line.salesOrderLineId,
        name: line.name,
        fullName: line.fullName,
        unit: parseStockUnit(line.unit),
        unitPrice: line.unitPrice,
        orderedMicros: line.quantityMicros,
        receivedMicros,
        returnedMicros,
        netReceivedMicros: receivedMicros - returnedMicros,
      };
    });
  const state = purchaseOrderState(
    { closed: order.closedAt !== null, cancelled: order.cancelledAt !== null },
    lines,
  );
  return {
    id: order.id,
    code: order.code,
    origin: parsePurchaseOrigin(order.origin),
    salesOrderId: order.salesOrderId,
    supplierId: order.supplierId,
    unit: parsePurchaseUnit(order.unit),
    vatRate: order.vatRate,
    invoiced: order.invoiced,
    invoiceNumber: order.invoiceNumber ?? null,
    note: order.note,
    closedAt: order.closedAt,
    cancelledAt: order.cancelledAt,
    createdBy: order.createdBy,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    state,
    amount: purchaseOrderAmount(state, order.vatRate, lines),
    hasPostedReceipts: posted.length > 0,
    lines,
    receipts: [...receipts].sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime()),
  };
}

async function loadRecords(env: Env, orders: readonly OrderRow[]): Promise<PurchaseOrderRecord[]> {
  if (orders.length === 0) return [];
  const db = dbFor(env);
  const ids = [...new Set(orders.map((order) => order.id))];
  const lineRows: (typeof purchaseOrderLine.$inferSelect)[] = [];
  const receiptRows: (typeof receipt.$inferSelect)[] = [];
  for (const chunk of chunkIds(ids)) {
    const [lines, receipts] = await Promise.all([
      db.select().from(purchaseOrderLine).where(inArray(purchaseOrderLine.purchaseOrderId, chunk)).all(),
      db.select().from(receipt).where(inArray(receipt.purchaseOrderId, chunk)).all(),
    ]);
    lineRows.push(...lines);
    receiptRows.push(...receipts);
  }
  const receiptLineRows =
    receiptRows.length === 0
      ? []
      : await (async () => {
          const out: (typeof receiptLine.$inferSelect)[] = [];
          for (const chunk of chunkIds(receiptRows.map((row) => row.id))) {
            out.push(
              ...(await db
                .select()
                .from(receiptLine)
                .where(inArray(receiptLine.receiptId, chunk))
                .all()),
            );
          }
          return out;
        })();
  const receipts = receiptRows.map((row) => toReceipt(row, receiptLineRows));
  return orders.map((order) =>
    assemble(
      order,
      lineRows,
      receipts.filter((entry) => entry.purchaseOrderId === order.id),
    ),
  );
}

export async function listPurchaseOrderRecords(env: Env): Promise<PurchaseOrderRecord[]> {
  const orders = await dbFor(env).select().from(purchaseOrder).all();
  const records = await loadRecords(env, orders);
  return records.sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
}

export async function readPurchaseOrderRecord(env: Env, id: string): Promise<PurchaseOrderRecord | null> {
  const found = await dbFor(env).select().from(purchaseOrder).where(eq(purchaseOrder.id, id)).get();
  if (!found) return null;
  const [record] = await loadRecords(env, [found]);
  return record ?? null;
}

export async function findPurchaseOrderIdForReceipt(env: Env, receiptId: string): Promise<string | null> {
  const found = await dbFor(env)
    .select({ purchaseOrderId: receipt.purchaseOrderId })
    .from(receipt)
    .where(eq(receipt.id, receiptId))
    .get();
  return found?.purchaseOrderId ?? null;
}

export async function findReceiptByPhotoKey(
  env: Env,
  photoKey: string,
): Promise<{ id: string; purchaseOrderId: string; createdBy: string } | null> {
  const found = await dbFor(env)
    .select({ id: receipt.id, purchaseOrderId: receipt.purchaseOrderId, createdBy: receipt.createdBy })
    .from(receipt)
    .where(eq(receipt.proofPhotoKey, photoKey))
    .get();
  return found ?? null;
}

export async function livePurchaseOrdersForSalesOrders(
  env: Env,
  salesOrderIds: readonly string[],
): Promise<{ salesOrderId: string; id: string; code: string; createdAt: Date }[]> {
  if (salesOrderIds.length === 0) return [];
  const rows: { salesOrderId: string; id: string; code: string; createdAt: Date }[] = [];
  for (const chunk of chunkIds([...new Set(salesOrderIds.filter((id) => id !== ""))])) {
    const found = await dbFor(env)
      .select({
        salesOrderId: purchaseOrder.salesOrderId,
        id: purchaseOrder.id,
        code: purchaseOrder.code,
        createdAt: purchaseOrder.createdAt,
      })
      .from(purchaseOrder)
      .where(and(inArray(purchaseOrder.salesOrderId, chunk), isNull(purchaseOrder.cancelledAt)))
      .all();
    rows.push(...found.filter((row) => row.salesOrderId !== null).map((row) => ({ ...row, salesOrderId: row.salesOrderId as string })));
  }
  return rows;
}
