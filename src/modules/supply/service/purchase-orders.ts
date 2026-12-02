import { and, eq, inArray, isNull } from "drizzle-orm";

import { allocateCode, recordChange, recordFields, type Actor, type Env } from "../../platform/public.ts";
import { assertBlowingMonthOpen } from "../../cash/public.ts";
import {
  purchaseOrderAmount,
  purchaseOrderState,
  parsePurchaseLineKind,
  parsePurchaseOrigin,
  parsePurchaseUnit,
  parseReceiptState,
  parseReturnReason,
  parseStockUnit,
  SupplyError,
  type PurchaseLineKind,
  type PurchaseOrderState,
  type PurchaseOrigin,
  type PurchaseUnit,
  type ReceiptState,
  type ReturnReason,
  type StockUnit,
} from "../model/supply.ts";
import { purchaseOrder, purchaseOrderLine, receipt, receiptLine } from "../schema.ts";
import { dbFor } from "./db.ts";
import { appendStockMovements, assertStockCovers, type StockMovement } from "./stock.ts";

export type PurchaseLineInput = {
  id: string | null;
  kind: PurchaseLineKind;
  materialId: string | null;
  productId: string | null;
  salesOrderLineId: string | null;
  name: string;
  fullName: string | null;
  unit: StockUnit;
  quantityMicros: number;
  unitPrice: number;
};

export type PurchaseOrderInput = {
  origin: PurchaseOrigin;
  salesOrderId: string | null;
  supplierId: string;
  unit: PurchaseUnit;
  note: string | null;
  lines: PurchaseLineInput[];
};

type ReceiptLineRecord = { id: string; purchaseOrderLineId: string; quantityMicros: number };

export type ReceiptRecord = {
  id: string;
  code: string;
  purchaseOrderId: string;
  state: ReceiptState;
  isReturn: boolean;
  returnAgainst: string | null;
  returnReason: ReturnReason | null;
  proofPhotoKey: string | null;
  note: string | null;
  createdBy: string;
  postedBy: string | null;
  postedAt: Date | null;
  createdAt: Date;
  lines: ReceiptLineRecord[];
};

export type PurchaseLineRecord = {
  id: string;
  position: number;
  kind: PurchaseLineKind;
  materialId: string | null;
  productId: string | null;
  salesOrderLineId: string | null;
  name: string;
  fullName: string | null;
  unit: StockUnit;
  unitPrice: number;
  orderedMicros: number;
  receivedMicros: number;
  returnedMicros: number;
  netReceivedMicros: number;
};

export type PurchaseOrderRecord = {
  id: string;
  code: string;
  origin: PurchaseOrigin;
  salesOrderId: string | null;
  supplierId: string;
  unit: PurchaseUnit;
  vatRate: number;
  invoiced: boolean;
  note: string | null;
  closedAt: Date | null;
  cancelledAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  state: PurchaseOrderState;
  amount: number;
  hasPostedReceipts: boolean;
  lines: PurchaseLineRecord[];
  receipts: ReceiptRecord[];
};

type OrderRow = typeof purchaseOrder.$inferSelect;
type LineRow = typeof purchaseOrderLine.$inferSelect;
type ReceiptRow = typeof receipt.$inferSelect;
type ReceiptLineRow = typeof receiptLine.$inferSelect;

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
  const ids = orders.map((order) => order.id);
  const [lineRows, receiptRows] = await Promise.all([
    db.select().from(purchaseOrderLine).where(inArray(purchaseOrderLine.purchaseOrderId, ids)).all(),
    db.select().from(receipt).where(inArray(receipt.purchaseOrderId, ids)).all(),
  ]);
  const receiptLineRows =
    receiptRows.length === 0
      ? []
      : await db
          .select()
          .from(receiptLine)
          .where(inArray(receiptLine.receiptId, receiptRows.map((row) => row.id)))
          .all();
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

export async function livePurchaseOrdersForSalesOrders(
  env: Env,
  salesOrderIds: readonly string[],
): Promise<{ salesOrderId: string; id: string; code: string; createdAt: Date }[]> {
  if (salesOrderIds.length === 0) return [];
  const rows = await dbFor(env)
    .select({
      salesOrderId: purchaseOrder.salesOrderId,
      id: purchaseOrder.id,
      code: purchaseOrder.code,
      createdAt: purchaseOrder.createdAt,
    })
    .from(purchaseOrder)
    .where(and(inArray(purchaseOrder.salesOrderId, [...salesOrderIds]), isNull(purchaseOrder.cancelledAt)))
    .all();
  return rows.flatMap((row) => (row.salesOrderId === null ? [] : [{ ...row, salesOrderId: row.salesOrderId }]));
}

async function insertLines(env: Env, purchaseOrderId: string, lines: readonly PurchaseLineInput[], now: Date) {
  const db = dbFor(env);
  let position = 0;
  for (const line of lines) {
    position += 1;
    await db.insert(purchaseOrderLine).values({
      id: line.id ?? crypto.randomUUID(),
      purchaseOrderId,
      position,
      kind: line.kind,
      materialId: line.materialId,
      productId: line.productId,
      salesOrderLineId: line.salesOrderLineId,
      name: line.name,
      fullName: line.fullName,
      unit: line.unit,
      quantityMicros: line.quantityMicros,
      unitPrice: line.unitPrice,
      createdAt: now,
      updatedAt: now,
    });
  }
}

export async function createPurchaseOrderRecord(
  env: Env,
  actor: Actor,
  createdBy: string,
  input: PurchaseOrderInput,
  now: Date = new Date(),
): Promise<PurchaseOrderRecord> {
  await assertBlowingMonthOpen(env, input.unit, now);
  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "PO" },
    requestId: `purchase-order:${id}`,
    at: now,
  });
  await dbFor(env).insert(purchaseOrder).values({
    id,
    code: allocated.code,
    origin: input.origin,
    salesOrderId: input.salesOrderId,
    supplierId: input.supplierId,
    unit: input.unit,
    vatRate: 8,
    invoiced: false,
    note: input.note,
    closedAt: null,
    cancelledAt: null,
    createdBy,
    createdAt: now,
    updatedAt: now,
  });
  await insertLines(env, id, input.lines, now);
  await recordChange(env, actor, { entity: "purchase_order", entityId: id, field: "state", before: null, after: "ordered" });
  const stored = await readPurchaseOrderRecord(env, id);
  if (!stored) throw new SupplyError("purchase_order_not_found", id);
  return stored;
}

function assertOpenForEdit(record: PurchaseOrderRecord): void {
  if (record.state === "cancel" || record.closedAt !== null) {
    throw new SupplyError("invalid_purchase_order_state", `${record.code} is ${record.state}`);
  }
  if (record.hasPostedReceipts) {
    throw new SupplyError("purchase_order_locked", `${record.code} froze when its first receipt posted`);
  }
}

function quantityText(micros: number): string {
  return String(micros / 1_000_000);
}

export async function editPurchaseOrderRecord(
  env: Env,
  actor: Actor,
  record: PurchaseOrderRecord,
  edit: { note: string | null; lines: PurchaseLineInput[] },
  reason: string,
  now: Date = new Date(),
): Promise<PurchaseOrderRecord> {
  assertOpenForEdit(record);
  await assertBlowingMonthOpen(env, record.unit, record.createdAt);
  const db = dbFor(env);
  const kept = new Map(record.lines.map((line) => [line.id, line]));
  for (const line of edit.lines) {
    if (line.id !== null && !kept.has(line.id)) {
      throw new SupplyError("line_not_found", `${line.id} is not a line of ${record.code}`);
    }
  }
  const nextIds = new Set(edit.lines.flatMap((line) => (line.id === null ? [] : [line.id])));
  const drafted = new Set(
    record.receipts.flatMap((entry) =>
      entry.state === "receipt_draft" ? entry.lines.map((line) => line.purchaseOrderLineId) : [],
    ),
  );
  const blocked = record.lines.find((line) => !nextIds.has(line.id) && drafted.has(line.id));
  if (blocked) {
    throw new SupplyError("purchase_order_locked", `${blocked.name} is on a draft receipt; cancel the draft first`);
  }
  for (const line of record.lines) {
    if (nextIds.has(line.id)) continue;
    await db.delete(purchaseOrderLine).where(eq(purchaseOrderLine.id, line.id));
    await recordChange(env, actor, {
      entity: "purchase_order_line",
      entityId: line.id,
      field: "removed",
      before: `${line.name} ${quantityText(line.orderedMicros)}`,
      after: null,
      reason,
    });
  }
  let position = 0;
  for (const line of edit.lines) {
    position += 1;
    const before = line.id === null ? undefined : kept.get(line.id);
    if (before === undefined) {
      const id = crypto.randomUUID();
      await db.insert(purchaseOrderLine).values({
        id,
        purchaseOrderId: record.id,
        position,
        kind: line.kind,
        materialId: line.materialId,
        productId: line.productId,
        salesOrderLineId: line.salesOrderLineId,
        name: line.name,
        fullName: line.fullName,
        unit: line.unit,
        quantityMicros: line.quantityMicros,
        unitPrice: line.unitPrice,
        createdAt: now,
        updatedAt: now,
      });
      await recordChange(env, actor, {
        entity: "purchase_order_line",
        entityId: id,
        field: "added",
        before: null,
        after: `${line.name} ${quantityText(line.quantityMicros)}`,
        reason,
      });
      continue;
    }
    await db
      .update(purchaseOrderLine)
      .set({
        position,
        name: line.name,
        fullName: line.fullName,
        quantityMicros: line.quantityMicros,
        unitPrice: line.unitPrice,
        updatedAt: now,
      })
      .where(eq(purchaseOrderLine.id, before.id));
    await recordFields(
      env,
      actor,
      "purchase_order_line",
      before.id,
      [
        { field: "name", before: before.name, after: line.name },
        { field: "full_name", before: before.fullName, after: line.fullName },
        { field: "quantity", before: quantityText(before.orderedMicros), after: quantityText(line.quantityMicros) },
        { field: "unit_price", before: String(before.unitPrice), after: String(line.unitPrice) },
      ],
      reason,
    );
  }
  await db
    .update(purchaseOrder)
    .set({ note: edit.note, updatedAt: now })
    .where(eq(purchaseOrder.id, record.id));
  await recordFields(
    env,
    actor,
    "purchase_order",
    record.id,
    [
      { field: "note", before: record.note, after: edit.note },
      { field: "edit", before: null, after: "lines" },
    ],
    reason,
  );
  const stored = await readPurchaseOrderRecord(env, record.id);
  if (!stored) throw new SupplyError("purchase_order_not_found", record.id);
  return stored;
}

export async function closePurchaseOrderRecord(
  env: Env,
  actor: Actor,
  record: PurchaseOrderRecord,
  now: Date = new Date(),
): Promise<void> {
  if (record.state !== "partial_receipt") {
    throw new SupplyError("invalid_purchase_order_state", `${record.code} closes short only from partial_receipt`);
  }
  await assertBlowingMonthOpen(env, record.unit, record.createdAt);
  await dbFor(env).update(purchaseOrder).set({ closedAt: now, updatedAt: now }).where(eq(purchaseOrder.id, record.id));
  await recordChange(env, actor, {
    entity: "purchase_order",
    entityId: record.id,
    field: "state",
    before: record.state,
    after: "received",
    reason: "closed_short",
  });
}

export async function cancelPurchaseOrderRecord(
  env: Env,
  actor: Actor,
  record: PurchaseOrderRecord,
  paidAmount: number,
  reason: string | null,
  now: Date = new Date(),
): Promise<void> {
  if (record.state === "cancel") {
    throw new SupplyError("invalid_purchase_order_state", `${record.code} is already cancelled`);
  }
  if (record.lines.some((line) => line.netReceivedMicros > 0)) {
    throw new SupplyError("po_has_posted_receipts", `${record.code} holds received goods`);
  }
  if (paidAmount > 0) {
    throw new SupplyError("po_has_payments", `${record.code} carries posted supplier payments`);
  }
  await assertBlowingMonthOpen(env, record.unit, record.createdAt);
  for (const entry of record.receipts.filter((item) => item.state === "receipt_draft")) {
    await assertBlowingMonthOpen(env, record.unit, entry.createdAt);
  }
  const db = dbFor(env);
  await db.update(purchaseOrder).set({ cancelledAt: now, updatedAt: now }).where(eq(purchaseOrder.id, record.id));
  for (const entry of record.receipts.filter((item) => item.state === "receipt_draft")) {
    await db.update(receipt).set({ state: "cancel", updatedAt: now }).where(eq(receipt.id, entry.id));
  }
  await recordChange(env, actor, {
    entity: "purchase_order",
    entityId: record.id,
    field: "state",
    before: record.state,
    after: "cancel",
    ...(reason === null ? {} : { reason }),
  });
}

export async function setPurchaseOrderInvoiced(
  env: Env,
  actor: Actor,
  record: PurchaseOrderRecord,
  invoiced: boolean,
  now: Date = new Date(),
): Promise<void> {
  await assertBlowingMonthOpen(env, record.unit, record.createdAt);
  await dbFor(env).update(purchaseOrder).set({ invoiced, updatedAt: now }).where(eq(purchaseOrder.id, record.id));
  await recordChange(env, actor, {
    entity: "purchase_order",
    entityId: record.id,
    field: "invoiced",
    before: String(record.invoiced),
    after: String(invoiced),
  });
}

export type ReceiptLineInput = { purchaseOrderLineId: string; quantityMicros: number };

type ReturnInput = {
  returnAgainst: string;
  reason: ReturnReason;
  proofPhotoKey: string | null;
};

function stockKey(line: PurchaseLineRecord): { materialId: string | null; productId: string | null } {
  if (line.kind === "printed_film") return { materialId: line.materialId, productId: line.productId };
  if (line.kind === "pouch") return { materialId: null, productId: line.productId };
  return { materialId: line.materialId, productId: null };
}

function movementsFor(record: PurchaseOrderRecord, entry: Pick<ReceiptRecord, "id" | "isReturn" | "lines">): StockMovement[] {
  const byId = new Map(record.lines.map((line) => [line.id, line]));
  return entry.lines.map((item) => {
    const line = byId.get(item.purchaseOrderLineId);
    if (!line) throw new SupplyError("line_not_found", item.purchaseOrderLineId);
    return {
      move: entry.isReturn ? "supplier_return" : "receipt",
      ...stockKey(line),
      warehouse: record.unit,
      unit: line.unit,
      quantityMicros: entry.isReturn ? -item.quantityMicros : item.quantityMicros,
      referenceType: "receipt",
      referenceId: entry.id,
      referenceLineId: item.id,
    };
  });
}

function assertReceiptLines(record: PurchaseOrderRecord, lines: readonly ReceiptLineInput[]): void {
  if (lines.length === 0) throw new SupplyError("invalid_quantity", "a receipt carries at least one line");
  const ids = new Set(record.lines.map((line) => line.id));
  const seen = new Set<string>();
  for (const line of lines) {
    if (!ids.has(line.purchaseOrderLineId)) {
      throw new SupplyError("line_not_found", `${line.purchaseOrderLineId} is not a line of ${record.code}`);
    }
    if (seen.has(line.purchaseOrderLineId)) {
      throw new SupplyError("invalid_quantity", `${line.purchaseOrderLineId} appears twice`);
    }
    seen.add(line.purchaseOrderLineId);
  }
}

function assertReturnFits(record: PurchaseOrderRecord, against: string, lines: readonly ReceiptLineInput[]): void {
  const source = record.receipts.find((entry) => entry.id === against);
  if (!source || source.isReturn || source.state !== "receipt_done") {
    throw new SupplyError("invalid_return_qty", "a return points at a posted receipt of this purchase order");
  }
  const priorReturns = record.receipts.filter(
    (entry) => entry.isReturn && entry.state === "receipt_done" && entry.returnAgainst === against,
  );
  for (const line of lines) {
    const received = source.lines
      .filter((item) => item.purchaseOrderLineId === line.purchaseOrderLineId)
      .reduce((sum, item) => sum + item.quantityMicros, 0);
    const returned = priorReturns
      .flatMap((entry) => entry.lines)
      .filter((item) => item.purchaseOrderLineId === line.purchaseOrderLineId)
      .reduce((sum, item) => sum + item.quantityMicros, 0);
    if (line.quantityMicros > received - returned) {
      throw new SupplyError("invalid_return_qty", "the return exceeds what that receipt still holds");
    }
  }
}

async function insertReceipt(
  env: Env,
  createdBy: string,
  record: PurchaseOrderRecord,
  input: {
    lines: readonly ReceiptLineInput[];
    note: string | null;
    ret: ReturnInput | null;
  },
  now: Date,
): Promise<ReceiptRecord> {
  await assertBlowingMonthOpen(env, record.unit, now);
  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "PN" },
    requestId: `receipt:${id}`,
    at: now,
  });
  const db = dbFor(env);
  await db.insert(receipt).values({
    id,
    code: allocated.code,
    purchaseOrderId: record.id,
    state: "receipt_draft",
    isReturn: input.ret !== null,
    returnAgainst: input.ret?.returnAgainst ?? null,
    returnReason: input.ret?.reason ?? null,
    proofPhotoKey: input.ret?.proofPhotoKey ?? null,
    note: input.note,
    createdBy,
    postedBy: null,
    postedAt: null,
    createdAt: now,
    updatedAt: now,
  });
  const lines: ReceiptLineRecord[] = [];
  for (const line of input.lines) {
    const lineId = crypto.randomUUID();
    await db.insert(receiptLine).values({
      id: lineId,
      receiptId: id,
      purchaseOrderLineId: line.purchaseOrderLineId,
      quantityMicros: line.quantityMicros,
      createdAt: now,
    });
    lines.push({ id: lineId, purchaseOrderLineId: line.purchaseOrderLineId, quantityMicros: line.quantityMicros });
  }
  return {
    id,
    code: allocated.code,
    purchaseOrderId: record.id,
    state: "receipt_draft",
    isReturn: input.ret !== null,
    returnAgainst: input.ret?.returnAgainst ?? null,
    returnReason: input.ret?.reason ?? null,
    proofPhotoKey: input.ret?.proofPhotoKey ?? null,
    note: input.note,
    createdBy,
    postedBy: null,
    postedAt: null,
    createdAt: now,
    lines,
  };
}

async function postReceipt(
  env: Env,
  actor: Actor,
  postedBy: string,
  record: PurchaseOrderRecord,
  entry: ReceiptRecord,
  now: Date,
): Promise<void> {
  await assertBlowingMonthOpen(env, record.unit, entry.createdAt);
  await appendStockMovements(env, postedBy, movementsFor(record, entry), now);
  await dbFor(env)
    .update(receipt)
    .set({ state: "receipt_done", postedBy, postedAt: now, updatedAt: now })
    .where(eq(receipt.id, entry.id));
  await recordChange(env, actor, {
    entity: "receipt",
    entityId: entry.id,
    field: "state",
    before: "receipt_draft",
    after: "receipt_done",
  });
}

function assertReceivable(record: PurchaseOrderRecord): void {
  if (record.state !== "ordered" && record.state !== "partial_receipt") {
    throw new SupplyError("invalid_purchase_order_state", `${record.code} takes no further receipt`);
  }
}

export async function receiveGoods(
  env: Env,
  actor: Actor,
  employeeId: string,
  record: PurchaseOrderRecord,
  input: { lines: ReceiptLineInput[]; note: string | null; post: boolean },
  now: Date = new Date(),
): Promise<ReceiptRecord> {
  assertReceivable(record);
  assertReceiptLines(record, input.lines);
  const entry = await insertReceipt(env, employeeId, record, { lines: input.lines, note: input.note, ret: null }, now);
  await recordChange(env, actor, { entity: "receipt", entityId: entry.id, field: "state", before: null, after: "receipt_draft" });
  if (input.post) await postReceipt(env, actor, employeeId, record, entry, now);
  return entry;
}

export async function returnGoods(
  env: Env,
  actor: Actor,
  employeeId: string,
  record: PurchaseOrderRecord,
  input: { lines: ReceiptLineInput[]; note: string | null; post: boolean; ret: ReturnInput },
  now: Date = new Date(),
): Promise<ReceiptRecord> {
  if (record.state === "cancel") {
    throw new SupplyError("invalid_purchase_order_state", `${record.code} is cancelled`);
  }
  assertReceiptLines(record, input.lines);
  assertReturnFits(record, input.ret.returnAgainst, input.lines);
  await assertStockCovers(env, movementsFor(record, { id: "pending", isReturn: true, lines: input.lines.map((line) => ({ id: "pending", ...line })) }));
  const entry = await insertReceipt(env, employeeId, record, { lines: input.lines, note: input.note, ret: input.ret }, now);
  await recordChange(env, actor, { entity: "receipt", entityId: entry.id, field: "state", before: null, after: "receipt_draft" });
  if (input.post) await postReceipt(env, actor, employeeId, record, entry, now);
  return entry;
}

export async function attachReturnPhoto(
  env: Env,
  actor: Actor,
  record: PurchaseOrderRecord,
  receiptId: string,
  proofPhotoKey: string,
): Promise<void> {
  const entry = record.receipts.find((item) => item.id === receiptId);
  if (!entry || !entry.isReturn) throw new SupplyError("receipt_not_found", receiptId);
  if (entry.state !== "receipt_draft") {
    throw new SupplyError("invalid_receipt_state", `${entry.code} is not a draft`);
  }
  const now = new Date();
  await dbFor(env)
    .update(receipt)
    .set({ proofPhotoKey, updatedAt: now })
    .where(eq(receipt.id, receiptId));
  await recordChange(env, actor, {
    entity: "receipt",
    entityId: receiptId,
    field: "proof_photo_key",
    before: entry.proofPhotoKey,
    after: proofPhotoKey,
  });
}

export async function postDraftReceipt(
  env: Env,
  actor: Actor,
  employeeId: string,
  record: PurchaseOrderRecord,
  receiptId: string,
  now: Date = new Date(),
): Promise<void> {
  const entry = record.receipts.find((item) => item.id === receiptId);
  if (!entry) throw new SupplyError("receipt_not_found", receiptId);
  if (entry.state !== "receipt_draft") {
    throw new SupplyError("invalid_receipt_state", `${entry.code} is not a draft`);
  }
  if (entry.isReturn) {
    if (record.state === "cancel") throw new SupplyError("invalid_purchase_order_state", record.code);
    if (entry.proofPhotoKey === null) {
      throw new SupplyError("missing_proof_photo", `${entry.code} needs its proof photo before posting`);
    }
    assertReturnFits(record, entry.returnAgainst ?? "", entry.lines);
  } else {
    assertReceivable(record);
  }
  await postReceipt(env, actor, employeeId, record, entry, now);
}

export async function cancelDraftReceipt(
  env: Env,
  actor: Actor,
  record: PurchaseOrderRecord,
  receiptId: string,
  now: Date = new Date(),
): Promise<void> {
  const entry = record.receipts.find((item) => item.id === receiptId);
  if (!entry) throw new SupplyError("receipt_not_found", receiptId);
  if (entry.state !== "receipt_draft") {
    throw new SupplyError("invalid_receipt_state", `${entry.code} is posted or cancelled`);
  }
  await assertBlowingMonthOpen(env, record.unit, entry.createdAt);
  await dbFor(env).update(receipt).set({ state: "cancel", updatedAt: now }).where(eq(receipt.id, entry.id));
  await recordChange(env, actor, { entity: "receipt", entityId: entry.id, field: "state", before: "receipt_draft", after: "cancel" });
}
