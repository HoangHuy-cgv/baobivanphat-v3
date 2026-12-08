import {
  listSupplierAllocations,
  postedSupplierPaid,
  type SupplierAllocation,
} from "../../cash/public.ts";
import { listEmployeeNames } from "../../access/public.ts";
import {
  listPartners,
  readProducts,
  type CatalogPartner,
} from "../../catalog/public.ts";
import type { Env } from "../../platform/public.ts";
import {
  readOrderCodes,
  readOrderCustomerIds,
  readOrderLineDesignKeys,
  readOrderPurchaseHeaders,
  type OrderPurchaseHeader,
} from "../../sales/public.ts";
import {
  lineAmount,
  printOutstandingMicros,
  purchaseLineBasis,
  toQuantity,
  withVatRate,
  type PrintJobRecord,
  type PurchaseOrderRecord,
  type ReceiptRecord,
} from "../../supply/public.ts";

type ViewContext = {
  partners: Map<string, CatalogPartner>;
  paid: Map<string, number>;
  orderCodes: Map<string, string>;
  orderCustomers: Map<string, { id: string; name: string }>;
  orderHeaders: Map<string, OrderPurchaseHeader>;
  creatorNames: Map<string, string>;
  lineDesignKeys: Map<string, string>;
  materialSpecs: Map<string, string | null>;
};

export type { ViewContext };

export type ViewContextPreload = {
  partners: CatalogPartner[];
  allocations: SupplierAllocation[];
  orderCodes: Map<string, string>;
  orderCustomerIds: Map<string, string>;
  products: Map<string, { spec: { materialSpec: string | null } }>;
  orderHeaders: Map<string, OrderPurchaseHeader>;
  employeeNames: { id: string; name: string }[];
  lineDesignKeys: Map<string, string>;
};

export function buildViewContext(preloaded: ViewContextPreload): ViewContext {
  const partnersMap = new Map(
    preloaded.partners.map((partner) => [partner.id, partner]),
  );
  const orderCustomers = new Map(
    [...preloaded.orderCustomerIds.entries()].map(([orderId, customerId]) => {
      const partner = partnersMap.get(customerId);
      return [orderId, { id: customerId, name: partner?.name ?? "" }];
    }),
  );
  const materialSpecs = new Map(
    [...preloaded.products.entries()].map(([id, product]) => [
      id,
      product.spec.materialSpec ?? null,
    ]),
  );
  return {
    partners: partnersMap,
    paid: postedSupplierPaid(preloaded.allocations),
    orderCodes: preloaded.orderCodes,
    orderCustomers,
    orderHeaders: preloaded.orderHeaders,
    creatorNames: new Map(
      preloaded.employeeNames.map((entry) => [entry.id, entry.name]),
    ),
    lineDesignKeys: preloaded.lineDesignKeys,
    materialSpecs,
  };
}

export async function loadViewContext(
  env: Env,
  salesOrderIds: readonly string[],
  productIds: readonly string[] = [],
  salesOrderLineIds: readonly string[] = [],
): Promise<ViewContext> {
  const [
    partners,
    allocations,
    orderCodes,
    customerIds,
    products,
    orderHeaders,
    employeeNames,
    lineDesignKeys,
  ] = await Promise.all([
    listPartners(env),
    listSupplierAllocations(env),
    readOrderCodes(env, [...new Set(salesOrderIds)]),
    readOrderCustomerIds(env, [...new Set(salesOrderIds)]),
    readProducts(env, [...new Set(productIds)]),
    readOrderPurchaseHeaders(env, [...new Set(salesOrderIds)]),
    listEmployeeNames(env),
    readOrderLineDesignKeys(env, [...new Set(salesOrderLineIds)]),
  ]);
  return buildViewContext({
    partners,
    allocations,
    orderCodes,
    orderCustomerIds: customerIds,
    products,
    orderHeaders,
    employeeNames,
    lineDesignKeys,
  });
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
    proofPhotoUrl:
      entry.proofPhotoKey === null ? null : photoUrl(entry.proofPhotoKey),
    note: entry.note,
    createdAt: entry.createdAt.toISOString(),
    postedAt: entry.postedAt === null ? null : entry.postedAt.toISOString(),
    lines: entry.lines.map((line) => ({
      purchaseOrderLineId: line.purchaseOrderLineId,
      quantity: toQuantity(line.quantityMicros),
    })),
  };
}

export function purchaseOrderView(
  record: PurchaseOrderRecord,
  context: ViewContext,
) {
  const paid = context.paid.get(`purchase_order:${record.id}`) ?? 0;
  const open = record.state === "ordered" || record.state === "partial_receipt";
  const header =
    record.salesOrderId === null
      ? undefined
      : context.orderHeaders.get(record.salesOrderId);
  const subtotal = record.lines.reduce(
    (sum, line) =>
      sum + lineAmount(purchaseLineBasis(record.state, line), line.unitPrice),
    0,
  );
  return {
    id: record.id,
    code: record.code,
    origin: record.origin,
    state: record.state,
    salesOrderId: record.salesOrderId,
    salesOrderCode:
      record.salesOrderId === null
        ? null
        : (context.orderCodes.get(record.salesOrderId) ?? null),
    customer:
      record.salesOrderId === null
        ? null
        : (context.orderCustomers.get(record.salesOrderId) ?? null),
    supplier: partyOf(context, record.supplierId),
    unit: record.unit,
    subtotal,
    vat: withVatRate(subtotal, record.vatRate) - subtotal,
    invoiced: record.invoiced,
    invoiceNumber: record.invoiceNumber ?? null,
    note: record.note,
    createdBy: record.createdBy,
    createdByName: context.creatorNames.get(record.createdBy) ?? null,
    orderType: header?.orderType ?? null,
    route: header?.route ?? null,
    designFileKey: header?.designFileKey ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    amount: record.amount,
    paid,
    payable: record.state === "cancel" ? 0 : record.amount - paid,
    lines: record.lines.map((line) => ({
      id: line.id,
      kind: line.kind,
      materialId: line.materialId,
      productId: line.productId,
      salesOrderLineId: line.salesOrderLineId,
      designFileKey:
        line.salesOrderLineId === null
          ? null
          : (context.lineDesignKeys.get(line.salesOrderLineId) ?? null),
      name: line.name,
      fullName: line.fullName,
      unit: line.unit,
      quantity: toQuantity(line.orderedMicros),
      received: toQuantity(line.receivedMicros),
      returned: toQuantity(line.returnedMicros),
      netReceived: toQuantity(line.netReceivedMicros),
      unitPrice: line.unitPrice,
      lineAmount: lineAmount(
        purchaseLineBasis(record.state, line),
        line.unitPrice,
      ),
    })),
    receipts: record.receipts.map(receiptView),
    actions: {
      edit: open && !record.hasPostedReceipts,
      receive: open,
      close: record.state === "partial_receipt",
      cancel:
        record.state !== "cancel" &&
        record.lines.every((line) => line.netReceivedMicros <= 0) &&
        paid <= 0,
      return:
        record.state !== "cancel" &&
        record.receipts.some(
          (entry) => !entry.isReturn && entry.state === "receipt_done",
        ),
    },
  };
}

export function printJobView(record: PrintJobRecord, context: ViewContext) {
  const paid = context.paid.get(`print_job:${record.id}`) ?? 0;
  const untouched = record.lines.every(
    (line) => line.returnedMicros === 0 && line.damagedMicros === 0,
  );
  return {
    id: record.id,
    code: record.code,
    state: record.state,
    supplier: partyOf(context, record.supplierId),
    invoiced: record.invoiced,
    invoiceNumber: record.invoiceNumber ?? null,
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
      customer: context.orderCustomers.get(line.salesOrderId) ?? null,
      salesOrderLineId: line.salesOrderLineId,
      productId: line.productId,
      designFileKey: context.lineDesignKeys.get(line.salesOrderLineId) ?? null,
      name: line.name,
      brand: context.orderHeaders.get(line.salesOrderId)?.brand ?? null,
      materialSpec: context.materialSpecs.get(line.productId) ?? null,
      unit: line.unit,
      sent: toQuantity(line.sentMicros),
      returned: toQuantity(line.returnedMicros),
      damaged: toQuantity(line.damagedMicros),
      outstanding: toQuantity(printOutstandingMicros(line)),
      unitPrice: line.unitPrice,
      lineAmount: lineAmount(line.returnedMicros, line.unitPrice ?? 0),
    })),
    actions: {
      send: record.state === "job_draft",
      return: record.state === "sent" || record.state === "partial",
      cancel:
        (record.state === "job_draft" || record.state === "sent") && untouched,
    },
  };
}
