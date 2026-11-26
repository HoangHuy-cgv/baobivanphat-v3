import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { bomUnits } from "../../catalog/public.ts";
import { allocateCode, type Env } from "../../platform/public.ts";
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
  isDeliveryPhotoKey,
  parseDeliveryState,
  silkDeliveryRefusal,
  type DeliveryState,
} from "../model/delivery.ts";
import {
  parseQuantityMicros,
  SalesError,
  type ProductGroup,
} from "../model/order.ts";
import { delivery, deliveryLine } from "../schema.ts";
import { readLineProduction } from "./line-ledger.ts";
import { loadBundle, loadOrderView } from "./orders.ts";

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

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { delivery, deliveryLine } });
}

async function readDeliveredMicros(
  env: Env,
  lineIds: readonly string[],
): Promise<Map<string, number>> {
  const delivered = new Map<string, number>();
  const unique = [...new Set(lineIds.filter((id) => id !== ""))];
  if (unique.length === 0) return delivered;
  const marks = unique.map(() => "?").join(",");
  const result = await env.DB.prepare(
    "select dl.sales_order_line_id as lineId, coalesce(sum(dl.quantity_micros), 0) as delivered " +
      "from delivery_line dl join delivery d on d.id = dl.delivery_id " +
      "where d.state = 'delivery_done' and d.is_return = 0 " +
      `and dl.sales_order_line_id in (${marks}) group by dl.sales_order_line_id`,
  )
    .bind(...unique)
    .all<{ lineId: string; delivered: number }>();
  for (const row of result.results ?? []) delivered.set(row.lineId, Number(row.delivered));
  return delivered;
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
  for (const row of result.results ?? []) returned.set(row.lineId, Number(row.returned));
  return returned;
}

async function readSilkOutstandingMicros(env: Env, salesOrderId: string): Promise<number> {
  const result = await env.DB.prepare(
    "select pl.sent_micros as sentMicros, pl.returned_micros as returnedMicros, " +
      "pl.damaged_micros as damagedMicros from print_job_line pl " +
      "join print_job pj on pj.id = pl.print_job_id " +
      "where pj.state <> 'cancel' and pl.sales_order_id = ?",
  )
    .bind(salesOrderId)
    .all<{ sentMicros: number; returnedMicros: number; damagedMicros: number }>();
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

async function accessoriesDone(env: Env, lineIds: readonly string[]): Promise<boolean> {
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

export async function readDeliveryRecord(env: Env, deliveryId: string): Promise<DeliveryRecord> {
  const db = dbFor(env);
  const row = await db.select().from(delivery).where(eq(delivery.id, deliveryId)).get();
  if (row === undefined) {
    throw new SalesError("voucher_not_found", `${deliveryId} names no delivery`);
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
    throw new SalesError("order_not_found", `${input.salesOrderId} names no order`);
  }
  if (bundle.order.state !== "sale") {
    throw new SalesError("invalid_order_state", "a delivery drafts only against a sale order");
  }
  if (input.lines.length === 0) {
    throw new SalesError("invalid_quantity", "a delivery carries at least one line");
  }
  const byId = new Map(bundle.lines.map((line) => [line.id, line]));
  const seen = new Set<string>();
  const parsed = input.lines.map((entry) => {
    if (seen.has(entry.lineId)) {
      throw new SalesError("invalid_quantity", `a delivery names ${entry.lineId} once`);
    }
    seen.add(entry.lineId);
    const line = byId.get(entry.lineId);
    if (line === undefined) {
      throw new SalesError("line_not_found", `${entry.lineId} is not a line of the order`);
    }
    if (line.unitPrice === null) {
      throw new SalesError("line_missing_price", `${line.id} carries no unit price`);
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
      throw new SalesError(refusal, `${entry.quantityMicros} is not deliverable on ${entry.line.id}`);
    }
  }

  let photoUploadedBy: string | null = null;
  if (input.photoKey !== null) {
    if (!isDeliveryPhotoKey(input.photoKey) || (await env.MEDIA.head(input.photoKey)) === null) {
      throw new SalesError("missing_proof_photo", `${input.photoKey} is no uploaded delivery photo`);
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
    throw new SalesError("invalid_voucher_state", "a posted delivery photo is never replaced");
  }
  if (current.photoUploadedBy !== null && current.photoUploadedBy !== employeeId) {
    throw new SalesError("no_permission", "only the uploader replaces the delivery photo");
  }
  if (!isDeliveryPhotoKey(photoKey) || (await env.MEDIA.head(photoKey)) === null) {
    throw new SalesError("missing_proof_photo", `${photoKey} is no uploaded delivery photo`);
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
): Promise<DeliveryRecord> {
  const current = await readDeliveryRecord(env, deliveryId);
  const stateRefusal = deliveryStateRefusal({
    action: "post",
    state: current.state,
    photoKey: current.photoKey,
  });
  if (stateRefusal !== null) {
    throw new SalesError(stateRefusal, "a delivery posts only from a draft that carries its photo");
  }

  const bundle = await loadBundle(env, current.salesOrderId);
  if (bundle === null) {
    throw new SalesError("order_not_found", `${current.salesOrderId} names no order`);
  }
  if (bundle.order.state !== "sale") {
    throw new SalesError("invalid_order_state", "a delivery posts only against a sale order");
  }
  const order = await loadOrderView(env, current.salesOrderId);
  if (order === null) {
    throw new SalesError("order_not_found", `${current.salesOrderId} names no order`);
  }
  const paymentRefusal = deliveryPaymentRefusal({
    paymentMode: order.paymentMode,
    paidMicros: order.orderPaid,
    amountToCollectMicros: order.amountToCollect,
  });
  if (paymentRefusal !== null) {
    throw new SalesError(paymentRefusal, "the order is not paid up before delivery");
  }
  if (
    deliveryWaitingForAccessories({
      paymentMode: order.paymentMode,
      accessoryDone: await accessoriesDone(
        env,
        current.lines.map((line) => line.salesOrderLineId),
      ),
    })
  ) {
    throw new SalesError("invalid_voucher_state", "an accessory step on the line is not done");
  }
  const silkRefusal = silkDeliveryRefusal(
    await readSilkOutstandingMicros(env, current.salesOrderId),
  );
  if (silkRefusal !== null) {
    throw new SalesError(silkRefusal, "a silk print job line is still unreturned");
  }

  const orderLines = new Map(bundle.lines.map((line) => [line.id, line]));
  const lineIds = current.lines.map((line) => line.salesOrderLineId);
  const delivered = await readDeliveredMicros(env, lineIds);
  const production = await readLineProduction(env, lineIds);
  const silkReturned = await readSilkReturnedGood(env, current.salesOrderId);
  for (const line of current.lines) {
    const sold = orderLines.get(line.salesOrderLineId);
    if (sold === undefined) {
      throw new SalesError("line_not_found", `${line.salesOrderLineId} is not a line of the order`);
    }
    const facts = deliveryLineFacts({
      productGroup: sold.productGroup,
      printType: sold.printType,
      route: sold.route,
      orderedMicros: sold.quantityMicros,
      quantityMicros: line.quantityMicros,
      deliveredMicros: delivered.get(line.salesOrderLineId) ?? 0,
      producedMicros: production.get(line.salesOrderLineId)?.producedMicros ?? 0,
      silkReturnedGoodMicros: silkReturned.get(line.salesOrderLineId) ?? 0,
    });
    const refusal = deliveryLineRefusal(facts, line.quantityMicros);
    if (refusal !== null) {
      throw new SalesError(refusal, `${line.quantityMicros} is no longer deliverable on ${line.id}`);
    }
  }

  const groups = new Map<
    string,
    { productId: string; productGroup: ProductGroup; quantityMicros: number; lineIds: string[] }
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
    referenceLineId: group.lineIds.length === 1 ? (group.lineIds[0] ?? null) : null,
  }));
  await assertStockCovers(env, movements);

  const at = Math.floor(now.getTime() / 1000);
  const writeState = env.DB.prepare(
    "update delivery set state = 'delivery_done', posted_by = ?, posted_at = ?, updated_at = ? where id = ?",
  ).bind(employeeId, at, at, current.id);
  await env.DB.batch([
    ...movements.map((movement) => stockLedgerStatement(env, employeeId, movement, now)),
    writeState,
  ]);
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
