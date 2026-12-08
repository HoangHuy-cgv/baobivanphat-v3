import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { bomUnits, readProducts } from "../../catalog/public.ts";
import {
  allocateCode,
  tryClaimIdempotencyKey,
  type Env,
} from "../../platform/public.ts";
import {
  assertStockCovers,
  printOutstandingMicros,
  stockLedgerStatement,
  type StockMovement,
} from "../../supply/public.ts";
import {
  deliveryLineFacts,
  deliveryLineRefusal,
  deliveryPaymentRefusal,
  deliveryStateRefusal,
  deliveryWaitingForAccessories,
  deliverableMicros,
  isDeliveryPhotoKey,
  parseDeliveryState,
  silkDeliveryRefusal,
  type DeliverySource,
  type DeliveryState,
} from "../model/delivery.ts";
import {
  formatMicrosQuantity,
  parseQuantityMicros,
  QUANTITY_MICROS_SCALE,
  SalesError,
  type OrderView,
  type PaymentMode,
  type ProductGroup,
} from "../model/order.ts";
import { delivery, deliveryLine } from "../schema.ts";
import { readDeliveredMicros } from "./delivered.ts";
import { readLineProduction } from "./line-ledger.ts";
import { listOrderViews, loadBundle, loadOrderView } from "./orders.ts";

export type DeliveryLineRecord = {
  id: string;
  salesOrderLineId: string;
  productId: string;
  quantityMicros: number;
  unitPrice: number;
};

export type DeliveryRecord = {
  id: string;
  code: string;
  salesOrderId: string;
  state: DeliveryState;
  photoKey: string | null;
  photoUploadedBy: string | null;
  postedBy: string | null;
  postedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  lines: DeliveryLineRecord[];
};

export type DeliveryDraftInput = {
  salesOrderId: string;
  lines: readonly { lineId: string; quantity: string | number }[];
  photoKey: string | null;
};

export type DeliveryBlocker =
  "delivery_unpaid" | "silk_job_pending" | "accessories_pending";

export type DeliveryUnit = "kg" | "meter" | "piece";

export type DeliveryCandidateLine = {
  lineId: string;
  productId: string;
  productName: string;
  productCode: string;
  source: DeliverySource;
  unit: DeliveryUnit;
  ordered: string;
  produced: string;
  delivered: string;
  deliverable: string;
};

export type DeliveryCandidate = {
  orderId: string;
  orderCode: string;
  customerName: string;
  paymentMode: PaymentMode;
  blocked: DeliveryBlocker | null;
  lines: DeliveryCandidateLine[];
};

export type DeliveryNoteLine = {
  productName: string;
  unit: DeliveryUnit;
  quantity: string;
  unitPrice: number;
};

export type DeliveryNoteView = {
  id: string;
  code: string;
  orderCode: string;
  customerName: string;
  state: DeliveryState;
  photoKey: string | null;
  postedBy: string | null;
  postedAt: string | null;
  createdAt: string;
  lines: DeliveryNoteLine[];
};

export type DeliveryBoard = {
  candidates: DeliveryCandidate[];
  notes: DeliveryNoteView[];
};

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { delivery, deliveryLine } });
}

async function readSilkReturnedGood(
  env: Env,
  salesOrderId: string,
): Promise<Map<string, number>> {
  const returned = new Map<string, number>();
  const result = await env.DB.prepare(
    "select pl.sales_order_line_id as lineId, coalesce(sum(pl.returned_micros), 0) as returned " +
      "from print_job_line pl join print_job pj on pj.id = pl.print_job_id " +
      "where pj.state <> 'cancel' and pl.sales_order_id = ? group by pl.sales_order_line_id",
  )
    .bind(salesOrderId)
    .all<{ lineId: string; returned: number }>();
  for (const row of result.results ?? [])
    returned.set(row.lineId, Number(row.returned));
  return returned;
}

async function readSilkOutstandingMicros(
  env: Env,
  salesOrderId: string,
): Promise<number> {
  const result = await env.DB.prepare(
    "select pl.sent_micros as sentMicros, pl.returned_micros as returnedMicros, " +
      "pl.damaged_micros as damagedMicros from print_job_line pl " +
      "join print_job pj on pj.id = pl.print_job_id " +
      "where pj.state <> 'cancel' and pl.sales_order_id = ?",
  )
    .bind(salesOrderId)
    .all<{
      sentMicros: number;
      returnedMicros: number;
      damagedMicros: number;
    }>();
  let outstanding = 0;
  for (const row of result.results ?? []) {
    outstanding += printOutstandingMicros({
      sentMicros: Number(row.sentMicros),
      returnedMicros: Number(row.returnedMicros),
      damagedMicros: Number(row.damagedMicros),
    });
  }
  return outstanding;
}

async function accessoriesDone(
  env: Env,
  lineIds: readonly string[],
): Promise<boolean> {
  const unique = [...new Set(lineIds.filter((id) => id !== ""))];
  if (unique.length === 0) return true;
  const marks = unique.map(() => "?").join(",");
  const result = await env.DB.prepare(
    "select wos.done_at as doneAt " +
      "from work_order wo join work_order_stage wos on wos.work_order_id = wo.id " +
      `where wo.sales_order_line_id in (${marks}) and wo.state <> 'cancel' and wos.stage = 'accessories'`,
  )
    .bind(...unique)
    .all<{ doneAt: number | null }>();
  return (result.results ?? []).every((row) => row.doneAt !== null);
}

async function readSilkReturnedGoodBatch(
  env: Env,
  orderIds: readonly string[],
): Promise<Map<string, Map<string, number>>> {
  const byOrder = new Map<string, Map<string, number>>();
  for (const chunk of chunkOf([...new Set(orderIds)], 50)) {
    if (chunk.length === 0) continue;
    const marks = chunk.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "select pl.sales_order_id as orderId, pl.sales_order_line_id as lineId, coalesce(sum(pl.returned_micros), 0) as returned " +
        "from print_job_line pl join print_job pj on pj.id = pl.print_job_id " +
        `where pj.state <> 'cancel' and pl.sales_order_id in (${marks}) group by pl.sales_order_line_id`,
    )
      .bind(...chunk)
      .all<{ orderId: string; lineId: string; returned: number }>();
    for (const row of result.results ?? []) {
      let lines = byOrder.get(row.orderId);
      if (lines === undefined) {
        lines = new Map<string, number>();
        byOrder.set(row.orderId, lines);
      }
      lines.set(row.lineId, Number(row.returned));
    }
  }
  return byOrder;
}

async function readSilkOutstandingBatch(
  env: Env,
  orderIds: readonly string[],
): Promise<Map<string, number>> {
  const outstanding = new Map<string, number>();
  for (const chunk of chunkOf([...new Set(orderIds)], 50)) {
    if (chunk.length === 0) continue;
    const marks = chunk.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "select pl.sales_order_id as orderId, pl.sent_micros as sentMicros, pl.returned_micros as returnedMicros, " +
        "pl.damaged_micros as damagedMicros from print_job_line pl " +
        "join print_job pj on pj.id = pl.print_job_id " +
        `where pj.state <> 'cancel' and pl.sales_order_id in (${marks})`,
    )
      .bind(...chunk)
      .all<{
        orderId: string;
        sentMicros: number;
        returnedMicros: number;
        damagedMicros: number;
      }>();
    for (const row of result.results ?? []) {
      outstanding.set(
        row.orderId,
        (outstanding.get(row.orderId) ?? 0) +
          printOutstandingMicros({
            sentMicros: Number(row.sentMicros),
            returnedMicros: Number(row.returnedMicros),
            damagedMicros: Number(row.damagedMicros),
          }),
      );
    }
  }
  return outstanding;
}

function chunkOf(values: readonly string[], size: number): string[][] {
  const chunks: string[][] = [];
  for (let start = 0; start < values.length; start += size) {
    chunks.push(values.slice(start, start + size));
  }
  return chunks;
}

async function readAccessoryDoneBatch(
  env: Env,
  lineIds: readonly string[],
): Promise<Map<string, boolean>> {
  const unique = [...new Set(lineIds.filter((id) => id !== ""))];
  const doneByLine = new Map<string, boolean>();
  for (const id of unique) doneByLine.set(id, true);
  for (const chunk of chunkOf(unique, 50)) {
    if (chunk.length === 0) continue;
    const marks = chunk.map(() => "?").join(",");
    const result = await env.DB.prepare(
      "select wo.sales_order_line_id as lineId, wos.done_at as doneAt " +
        "from work_order wo join work_order_stage wos on wos.work_order_id = wo.id " +
        `where wo.sales_order_line_id in (${marks}) and wo.state <> 'cancel' and wos.stage = 'accessories'`,
    )
      .bind(...chunk)
      .all<{ lineId: string; doneAt: number | null }>();
    for (const row of result.results ?? []) {
      if (row.doneAt === null) doneByLine.set(row.lineId, false);
    }
  }
  return doneByLine;
}

export async function readDeliveryBlocker(
  env: Env,
  orderId: string,
  lineIds: readonly string[],
): Promise<DeliveryBlocker | null> {
  const order = await loadOrderView(env, orderId);
  if (order === null) return null;
  const paymentRefusal = deliveryPaymentRefusal({
    paymentMode: order.paymentMode,
    paidMicros: order.orderPaid,
    amountToCollectMicros: order.amountToCollect,
  });
  if (paymentRefusal !== null) return paymentRefusal;
  if (
    deliveryWaitingForAccessories({
      paymentMode: order.paymentMode,
      accessoryDone: await accessoriesDone(env, lineIds),
    })
  ) {
    return "accessories_pending";
  }
  return silkDeliveryRefusal(await readSilkOutstandingMicros(env, orderId));
}

export async function findDeliveryByPhotoKey(
  env: Env,
  photoKey: string,
): Promise<{
  id: string;
  salesOrderId: string;
  photoUploadedBy: string | null;
  createdBy: string;
} | null> {
  const found = await dbFor(env)
    .select({
      id: delivery.id,
      salesOrderId: delivery.salesOrderId,
      photoUploadedBy: delivery.photoUploadedBy,
      createdBy: delivery.createdBy,
    })
    .from(delivery)
    .where(eq(delivery.photoKey, photoKey))
    .get();
  return found ?? null;
}

export async function readDeliveryRecord(
  env: Env,
  deliveryId: string,
): Promise<DeliveryRecord> {
  const db = dbFor(env);
  const row = await db
    .select()
    .from(delivery)
    .where(eq(delivery.id, deliveryId))
    .get();
  if (row === undefined) {
    throw new SalesError(
      "voucher_not_found",
      `${deliveryId} names no delivery`,
    );
  }
  const lineRows = await db
    .select()
    .from(deliveryLine)
    .where(eq(deliveryLine.deliveryId, deliveryId))
    .orderBy(asc(deliveryLine.createdAt), asc(deliveryLine.id))
    .all();
  return {
    id: row.id,
    code: row.code,
    salesOrderId: row.salesOrderId,
    state: parseDeliveryState(row.state),
    photoKey: row.photoKey,
    photoUploadedBy: row.photoUploadedBy,
    postedBy: row.postedBy,
    postedAt: row.postedAt,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
    lines: lineRows.map((line) => ({
      id: line.id,
      salesOrderLineId: line.salesOrderLineId,
      productId: line.productId,
      quantityMicros: line.quantityMicros,
      unitPrice: line.unitPrice,
    })),
  };
}

export async function createDeliveryDraft(
  env: Env,
  employeeId: string,
  input: DeliveryDraftInput,
  now: Date = new Date(),
): Promise<DeliveryRecord> {
  const bundle = await loadBundle(env, input.salesOrderId);
  if (bundle === null) {
    throw new SalesError(
      "order_not_found",
      `${input.salesOrderId} names no order`,
    );
  }
  if (bundle.order.state !== "sale") {
    throw new SalesError(
      "invalid_order_state",
      "a delivery drafts only against a sale order",
    );
  }
  if (input.lines.length === 0) {
    throw new SalesError(
      "invalid_quantity",
      "a delivery carries at least one line",
    );
  }
  const byId = new Map(bundle.lines.map((line) => [line.id, line]));
  const seen = new Set<string>();
  const parsed = input.lines.map((entry) => {
    if (seen.has(entry.lineId)) {
      throw new SalesError(
        "invalid_quantity",
        `a delivery names ${entry.lineId} once`,
      );
    }
    seen.add(entry.lineId);
    const line = byId.get(entry.lineId);
    if (line === undefined) {
      throw new SalesError(
        "line_not_found",
        `${entry.lineId} is not a line of the order`,
      );
    }
    if (line.unitPrice === null) {
      throw new SalesError(
        "line_missing_price",
        `${line.id} carries no unit price`,
      );
    }
    return {
      line,
      unitPrice: line.unitPrice,
      quantityMicros: parseQuantityMicros(entry.quantity, line.productGroup),
    };
  });

  const lineIds = parsed.map((entry) => entry.line.id);
  const delivered = await readDeliveredMicros(env, lineIds);
  const production = await readLineProduction(env, lineIds);
  const silkReturned = await readSilkReturnedGood(env, bundle.order.id);
  for (const entry of parsed) {
    const facts = deliveryLineFacts({
      productGroup: entry.line.productGroup,
      printType: entry.line.printType,
      route: entry.line.route,
      orderedMicros: entry.line.quantityMicros,
      quantityMicros: entry.quantityMicros,
      deliveredMicros: delivered.get(entry.line.id) ?? 0,
      producedMicros: production.get(entry.line.id)?.producedMicros ?? 0,
      silkReturnedGoodMicros: silkReturned.get(entry.line.id) ?? 0,
    });
    const refusal = deliveryLineRefusal(facts, entry.quantityMicros);
    if (refusal !== null) {
      throw new SalesError(
        refusal,
        `${entry.quantityMicros} is not deliverable on ${entry.line.id}`,
      );
    }
  }

  let photoUploadedBy: string | null = null;
  if (input.photoKey !== null) {
    if (
      !isDeliveryPhotoKey(input.photoKey) ||
      (await env.MEDIA.head(input.photoKey)) === null
    ) {
      throw new SalesError(
        "missing_proof_photo",
        `${input.photoKey} is no uploaded delivery photo`,
      );
    }
    photoUploadedBy = employeeId;
  }

  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "PX" },
    requestId: `delivery:${id}`,
    at: now,
  });
  const db = dbFor(env);
  await db.insert(delivery).values({
    id,
    code: allocated.code,
    salesOrderId: bundle.order.id,
    state: "delivery_draft",
    isReturn: false,
    photoKey: input.photoKey,
    photoUploadedBy,
    postedBy: null,
    postedAt: null,
    createdBy: employeeId,
    createdAt: now,
    updatedAt: now,
  });
  for (const entry of parsed) {
    await db.insert(deliveryLine).values({
      id: crypto.randomUUID(),
      deliveryId: id,
      salesOrderLineId: entry.line.id,
      productId: entry.line.productId,
      quantityMicros: entry.quantityMicros,
      unitPrice: entry.unitPrice,
      createdAt: now,
    });
  }
  return readDeliveryRecord(env, id);
}

export async function replaceDeliveryPhoto(
  env: Env,
  employeeId: string,
  deliveryId: string,
  photoKey: string,
  now: Date = new Date(),
): Promise<DeliveryRecord> {
  const current = await readDeliveryRecord(env, deliveryId);
  if (current.state !== "delivery_draft") {
    throw new SalesError(
      "invalid_voucher_state",
      "a posted delivery photo is never replaced",
    );
  }
  if (
    current.photoUploadedBy !== null &&
    current.photoUploadedBy !== employeeId
  ) {
    throw new SalesError(
      "no_permission",
      "only the uploader replaces the delivery photo",
    );
  }
  if (
    !isDeliveryPhotoKey(photoKey) ||
    (await env.MEDIA.head(photoKey)) === null
  ) {
    throw new SalesError(
      "missing_proof_photo",
      `${photoKey} is no uploaded delivery photo`,
    );
  }
  await dbFor(env)
    .update(delivery)
    .set({ photoKey, photoUploadedBy: employeeId, updatedAt: now })
    .where(eq(delivery.id, deliveryId));
  return readDeliveryRecord(env, deliveryId);
}

export async function confirmDelivery(
  env: Env,
  employeeId: string,
  deliveryId: string,
  now: Date = new Date(),
  idempotencyKey: string | null = null,
): Promise<DeliveryRecord> {
  if (idempotencyKey !== null) {
    const claimed = await tryClaimIdempotencyKey(env, {
      route: "delivery-confirm",
      resourceId: deliveryId,
      key: idempotencyKey,
      at: now,
    });
    if (!claimed) {
      const replay = await readDeliveryRecord(env, deliveryId);
      if (replay.state !== "delivery_draft") return replay;
      throw new SalesError(
        "invalid_voucher_state",
        "a delivery posts only once for an idempotency key",
      );
    }
  }
  const current = await readDeliveryRecord(env, deliveryId);
  const stateRefusal = deliveryStateRefusal({
    action: "post",
    state: current.state,
    photoKey: current.photoKey,
  });
  if (stateRefusal !== null) {
    throw new SalesError(
      stateRefusal,
      "a delivery posts only from a draft that carries its photo",
    );
  }

  const bundle = await loadBundle(env, current.salesOrderId);
  if (bundle === null) {
    throw new SalesError(
      "order_not_found",
      `${current.salesOrderId} names no order`,
    );
  }
  if (bundle.order.state !== "sale") {
    throw new SalesError(
      "invalid_order_state",
      "a delivery posts only against a sale order",
    );
  }
  const blocker = await readDeliveryBlocker(
    env,
    current.salesOrderId,
    current.lines.map((line) => line.salesOrderLineId),
  );
  if (blocker === "accessories_pending") {
    throw new SalesError(
      "invalid_voucher_state",
      "an accessory step on the line is not done",
    );
  }
  if (blocker === "delivery_unpaid") {
    throw new SalesError(blocker, "the order is not paid up before delivery");
  }
  if (blocker === "silk_job_pending") {
    throw new SalesError(blocker, "a silk print job line is still unreturned");
  }

  const orderLines = new Map(bundle.lines.map((line) => [line.id, line]));
  const lineIds = current.lines.map((line) => line.salesOrderLineId);
  const delivered = await readDeliveredMicros(env, lineIds);
  const production = await readLineProduction(env, lineIds);
  const silkReturned = await readSilkReturnedGood(env, current.salesOrderId);
  for (const line of current.lines) {
    const sold = orderLines.get(line.salesOrderLineId);
    if (sold === undefined) {
      throw new SalesError(
        "line_not_found",
        `${line.salesOrderLineId} is not a line of the order`,
      );
    }
    const facts = deliveryLineFacts({
      productGroup: sold.productGroup,
      printType: sold.printType,
      route: sold.route,
      orderedMicros: sold.quantityMicros,
      quantityMicros: line.quantityMicros,
      deliveredMicros: delivered.get(line.salesOrderLineId) ?? 0,
      producedMicros:
        production.get(line.salesOrderLineId)?.producedMicros ?? 0,
      silkReturnedGoodMicros: silkReturned.get(line.salesOrderLineId) ?? 0,
    });
    const refusal = deliveryLineRefusal(facts, line.quantityMicros);
    if (refusal !== null) {
      throw new SalesError(
        refusal,
        `${line.quantityMicros} is no longer deliverable on ${line.id}`,
      );
    }
  }

  const groups = new Map<
    string,
    {
      productId: string;
      productGroup: ProductGroup;
      quantityMicros: number;
      lineIds: string[];
    }
  >();
  for (const line of current.lines) {
    const sold = orderLines.get(line.salesOrderLineId);
    if (sold === undefined) continue;
    const group = groups.get(line.productId) ?? {
      productId: line.productId,
      productGroup: sold.productGroup,
      quantityMicros: 0,
      lineIds: [],
    };
    group.quantityMicros += line.quantityMicros;
    group.lineIds.push(line.id);
    groups.set(line.productId, group);
  }
  const movements: StockMovement[] = [...groups.values()].map((group) => ({
    move: "delivery",
    materialId: null,
    productId: group.productId,
    warehouse: "van_phat",
    unit: bomUnits(group.productGroup).per,
    quantityMicros: -group.quantityMicros,
    referenceType: "delivery",
    referenceId: current.id,
    referenceLineId:
      group.lineIds.length === 1 ? (group.lineIds[0] ?? null) : null,
  }));
  await assertStockCovers(env, movements);

  const at = Math.floor(now.getTime() / 1000);
  const claim = (await env.DB.prepare(
    "update delivery set state = 'delivery_done', posted_by = ?, posted_at = ?, updated_at = ? " +
      "where id = ? and state = 'delivery_draft'",
  )
    .bind(employeeId, at, at, current.id)
    .run()) as unknown as { meta?: { changes?: unknown } };
  if (Number(claim?.meta?.changes ?? 0) !== 1) {
    throw new SalesError(
      "invalid_voucher_state",
      `${current.code} is already posted`,
    );
  }
  await env.DB.batch(
    movements.map((movement) =>
      stockLedgerStatement(env, employeeId, movement, now),
    ),
  );
  return readDeliveryRecord(env, current.id);
}

export async function cancelDeliveryDraft(
  env: Env,
  deliveryId: string,
  now: Date = new Date(),
): Promise<DeliveryRecord> {
  const current = await readDeliveryRecord(env, deliveryId);
  const refusal = deliveryStateRefusal({
    action: "cancel",
    state: current.state,
    photoKey: current.photoKey,
  });
  if (refusal !== null) {
    throw new SalesError(refusal, "only a draft delivery cancels");
  }
  await dbFor(env)
    .update(delivery)
    .set({ state: "cancel", updatedAt: now })
    .where(eq(delivery.id, deliveryId));
  return readDeliveryRecord(env, deliveryId);
}

type DeliveryNoteRow = {
  id: string;
  code: string;
  state: string;
  photoKey: string | null;
  postedBy: string | null;
  postedAt: number | null;
  createdAt: number;
  orderCode: string;
  customerName: string;
};

type DeliveryNoteLineRow = {
  deliveryId: string;
  productId: string;
  quantityMicros: number;
  unitPrice: number;
};

function isoFromSeconds(value: number): string {
  return new Date(Number(value) * 1000).toISOString();
}

async function readDeliveryNotes(env: Env): Promise<DeliveryNoteView[]> {
  const result = await env.DB.prepare(
    "select d.id as id, d.code as code, d.state as state, d.photo_key as photoKey, " +
      "d.posted_by as postedBy, d.posted_at as postedAt, d.created_at as createdAt, o.code as orderCode, " +
      "p.name as customerName " +
      "from delivery d join sales_order o on o.id = d.sales_order_id " +
      "left join partner p on p.id = o.customer_id " +
      "order by d.created_at desc, d.id desc",
  ).all<DeliveryNoteRow>();
  const notes = result.results ?? [];
  if (notes.length === 0) return [];
  const marks = notes.map(() => "?").join(",");
  const lineResult = await env.DB.prepare(
    "select dl.delivery_id as deliveryId, dl.product_id as productId, " +
      "dl.quantity_micros as quantityMicros, dl.unit_price as unitPrice from delivery_line dl " +
      `where dl.delivery_id in (${marks}) order by dl.created_at asc, dl.id asc`,
  )
    .bind(...notes.map((note) => note.id))
    .all<DeliveryNoteLineRow>();
  const lineRows = lineResult.results ?? [];
  const products = await readProducts(env, [
    ...new Set(lineRows.map((line) => line.productId)),
  ]);
  const linesByDelivery = new Map<string, DeliveryNoteLine[]>();
  for (const row of lineRows) {
    const product = products.get(row.productId);
    if (product === undefined) continue;
    const lines = linesByDelivery.get(row.deliveryId) ?? [];
    lines.push({
      productName: product.name,
      unit: bomUnits(product.productGroup).per,
      quantity: formatMicrosQuantity(Number(row.quantityMicros)),
      unitPrice: Number(row.unitPrice),
    });
    linesByDelivery.set(row.deliveryId, lines);
  }
  return notes.map((note) => ({
    id: note.id,
    code: note.code,
    orderCode: note.orderCode,
    customerName: note.customerName ?? "",
    state: parseDeliveryState(note.state),
    photoKey: note.photoKey,
    postedBy: note.postedBy,
    postedAt: note.postedAt === null ? null : isoFromSeconds(note.postedAt),
    createdAt: isoFromSeconds(note.createdAt),
    lines: linesByDelivery.get(note.id) ?? [],
  }));
}

export async function readDeliveryBoard(env: Env): Promise<DeliveryBoard> {
  const views = (await listOrderViews(env)).filter(
    (view) => view.state === "sale",
  );
  const products = await readProducts(env, [
    ...new Set(
      views.flatMap((view) => view.lines.map((line) => line.productId)),
    ),
  ]);
  const saleOrderIds = views.map((view) => view.id);
  const [silkReturnedByOrder, silkOutstandingByOrder, accessoryDoneByLine] =
    await Promise.all([
      readSilkReturnedGoodBatch(env, saleOrderIds),
      readSilkOutstandingBatch(env, saleOrderIds),
      readAccessoryDoneBatch(
        env,
        views.flatMap((view) => view.lines.map((line) => line.id)),
      ),
    ]);
  const candidates: DeliveryCandidate[] = [];
  for (const view of views) {
    const silkReturned =
      silkReturnedByOrder.get(view.id) ?? new Map<string, number>();
    const lines: DeliveryCandidateLine[] = [];
    for (const line of view.lines) {
      const product = products.get(line.productId);
      const productGroup = product?.productGroup ?? line.productGroup;
      const deliveredMicros = Math.round(
        line.ledger.delivered * QUANTITY_MICROS_SCALE,
      );
      const producedMicros = Math.round(
        line.ledger.produced * QUANTITY_MICROS_SCALE,
      );
      const facts = deliveryLineFacts({
        productGroup,
        printType: line.printType,
        route: line.route,
        orderedMicros: line.quantityMicros,
        quantityMicros: 0,
        deliveredMicros,
        producedMicros,
        silkReturnedGoodMicros: silkReturned.get(line.id) ?? 0,
      });
      const deliverable = deliverableMicros(facts);
      if (deliverable <= 0) continue;
      lines.push({
        lineId: line.id,
        productId: line.productId,
        productName: product?.name ?? line.productName,
        productCode: product?.code ?? line.productCode,
        source: facts.source,
        unit: bomUnits(productGroup).per,
        ordered: formatMicrosQuantity(line.quantityMicros),
        produced: formatMicrosQuantity(facts.producedMicros),
        delivered: formatMicrosQuantity(deliveredMicros),
        deliverable: formatMicrosQuantity(deliverable),
      });
    }
    if (lines.length === 0) continue;
    candidates.push({
      orderId: view.id,
      orderCode: view.code,
      customerName: view.customer.name,
      paymentMode: view.paymentMode,
      blocked: blockerForSaleView(
        view,
        lines,
        silkOutstandingByOrder,
        accessoryDoneByLine,
      ),
      lines,
    });
  }
  return { candidates, notes: await readDeliveryNotes(env) };
}

function blockerForSaleView(
  view: Pick<OrderView, "id" | "paymentMode" | "orderPaid" | "amountToCollect">,
  lines: readonly { lineId: string }[],
  silkOutstandingByOrder: Map<string, number>,
  accessoryDoneByLine: Map<string, boolean>,
): DeliveryBlocker | null {
  const paymentRefusal = deliveryPaymentRefusal({
    paymentMode: view.paymentMode,
    paidMicros: view.orderPaid,
    amountToCollectMicros: view.amountToCollect,
  });
  if (paymentRefusal !== null) return paymentRefusal;
  if (
    deliveryWaitingForAccessories({
      paymentMode: view.paymentMode,
      accessoryDone: lines.every(
        (line) => accessoryDoneByLine.get(line.lineId) ?? true,
      ),
    })
  ) {
    return "accessories_pending";
  }
  return silkDeliveryRefusal(silkOutstandingByOrder.get(view.id) ?? 0);
}
