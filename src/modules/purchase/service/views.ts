import { listSupplierAllocations } from "../../cash/public.ts";
import { listPartners, type CatalogPartner } from "../../catalog/public.ts";
import type { Env } from "../../platform/public.ts";
import { readOrderCodes } from "../../sales/public.ts";
import {
  lineAmount,
  toQuantity,
  type PrintJobRecord,
  type PurchaseOrderRecord,
  type ReceiptRecord,
} from "../../supply/public.ts";

export type ViewContext = {
  partners: Map<string, CatalogPartner>;
  paid: Map<string, number>;
  orderCodes: Map<string, string>;
};

export async function loadViewContext(env: Env, salesOrderIds: readonly string[]): Promise<ViewContext> {
  const [partners, allocations, orderCodes] = await Promise.all([
    listPartners(env),
    listSupplierAllocations(env),
    readOrderCodes(env, [...new Set(salesOrderIds)]),
  ]);
  const paid = new Map<string, number>();
  for (const line of allocations) {
    if (line.state !== "posted") continue;
    const key = `${line.referenceType}:${line.referenceId}`;
    paid.set(key, (paid.get(key) ?? 0) + line.allocatedAmount);
  }
  return { partners: new Map(partners.map((partner) => [partner.id, partner])), paid, orderCodes };
}

function partyOf(context: ViewContext, id: string) {
  const partner = context.partners.get(id);
  return { id, code: partner?.code ?? "", name: partner?.name ?? "" };
}

export function photoUrl(key: string): string {
  return `/api/purchase/photos/${encodeURIComponent(key)}`;
}

export function receiptView(entry: ReceiptRecord) {
  return {
    id: entry.id,
    code: entry.code,
    state: entry.state,
    isReturn: entry.isReturn,
    returnAgainst: entry.returnAgainst,
    returnReason: entry.returnReason,
    proofPhotoKey: entry.proofPhotoKey,
    proofPhotoUrl: entry.proofPhotoKey === null ? null : photoUrl(entry.proofPhotoKey),
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
    postedAt: entry.postedAt === null ? null : entry.postedAt.toISOString(),
    lines: entry.lines.map((line) => ({
      purchaseOrderLineId: line.purchaseOrderLineId,
      quantity: toQuantity(line.quantityMicros),
    })),
  };
}

export type ReceiptView = ReturnType<typeof receiptView>;

export function purchaseOrderView(record: PurchaseOrderRecord, context: ViewContext) {
  const paid = context.paid.get(`purchase_order:${record.id}`) ?? 0;
  const open = record.state === "ordered" || record.state === "partial_receipt";
  return {
    id: record.id,
    code: record.code,
    origin: record.origin,
    state: record.state,
    salesOrderId: record.salesOrderId,
    salesOrderCode: record.salesOrderId === null ? null : (context.orderCodes.get(record.salesOrderId) ?? null),
    supplier: partyOf(context, record.supplierId),
    unit: record.unit,
    vatRate: record.vatRate,
    invoiced: record.invoiced,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
    amount: record.amount,
    paid,
    payable: record.state === "cancel" ? 0 : record.amount - paid,
    lines: record.lines.map((line) => ({
      id: line.id,
      kind: line.kind,
      materialId: line.materialId,
      productId: line.productId,
      salesOrderLineId: line.salesOrderLineId,
      name: line.name,
      fullName: line.fullName,
      unit: line.unit,
      quantity: toQuantity(line.orderedMicros),
      received: toQuantity(line.receivedMicros),
      returned: toQuantity(line.returnedMicros),
      netReceived: toQuantity(line.netReceivedMicros),
      unitPrice: line.unitPrice,
      lineAmount: lineAmount(line.orderedMicros, line.unitPrice),
    })),
    receipts: record.receipts.map(receiptView),
    actions: {
      edit: open && !record.hasPostedReceipts,
      receive: open,
      close: record.state === "partial_receipt",
      cancel: record.state !== "cancel" && record.lines.every((line) => line.netReceivedMicros <= 0) && paid <= 0,
      return: record.state !== "cancel" && record.receipts.some((entry) => !entry.isReturn && entry.state === "receipt_done"),
    },
  };
}

export type PurchaseOrderView = ReturnType<typeof purchaseOrderView>;

export function printJobView(record: PrintJobRecord, context: ViewContext) {
  const paid = context.paid.get(`print_job:${record.id}`) ?? 0;
  const untouched = record.lines.every((line) => line.returnedMicros === 0 && line.damagedMicros === 0);
  return {
    id: record.id,
    code: record.code,
    state: record.state,
    supplier: partyOf(context, record.supplierId),
    invoiced: record.invoiced,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
    sentAt: record.sentAt === null ? null : record.sentAt.toISOString(),
    amount: record.amount,
    paid,
    payable: record.state === "cancel" ? 0 : record.amount - paid,
    lines: record.lines.map((line) => ({
      id: line.id,
      salesOrderId: line.salesOrderId,
      salesOrderCode: context.orderCodes.get(line.salesOrderId) ?? null,
      salesOrderLineId: line.salesOrderLineId,
      productId: line.productId,
      name: line.name,
      unit: line.unit,
      sent: toQuantity(line.sentMicros),
      returned: toQuantity(line.returnedMicros),
      damaged: toQuantity(line.damagedMicros),
      outstanding: toQuantity(line.sentMicros - line.returnedMicros - line.damagedMicros),
      unitPrice: line.unitPrice,
      lineAmount: lineAmount(line.returnedMicros, line.unitPrice ?? 0),
    })),
    actions: {
      send: record.state === "job_draft",
      return: record.state === "sent" || record.state === "partial",
      cancel: (record.state === "job_draft" || record.state === "sent") && untouched,
    },
  };
}

export type PrintJobView = ReturnType<typeof printJobView>;
