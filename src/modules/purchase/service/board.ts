import { listMaterials, readBomLines, readProducts } from "../../catalog/public.ts";
import type { Env } from "../../platform/public.ts";
import { listOrderViews, orderSummary, type OrderView } from "../../sales/public.ts";
import {
  ACTIVE_PRINT_JOB_STATES,
  ACTIVE_PURCHASE_STATES,
  lineAmount,
  listPrintJobRecords,
  listPurchaseOrderRecords,
  toQuantity,
} from "../../supply/public.ts";
import { suggestLines } from "./suggest.ts";
import { isSilkLine, printUnitOf, sentMicrosBySalesLine } from "./print-jobs.ts";
import { json, withSession } from "./session.ts";
import { loadViewContext, printJobView, purchaseOrderView } from "./views.ts";

function orderHead(order: OrderView) {
  return {
    id: order.id,
    code: order.code,
    createdAt: order.createdAt,
    customer: order.customer,
    brand: order.brand,
    orderType: order.orderType,
    route: order.route,
    designFileKey: order.designFileKey,
    summary: orderSummary(order),
  };
}

export function purchaseBoard(env: Env, request: Request): Promise<Response> {
  return withSession(env, request, { screen: true, action: "see_supplier_prices_and_payables" }, async () => {
    const [orders, purchaseOrders, printJobs, materials] = await Promise.all([
      listOrderViews(env),
      listPurchaseOrderRecords(env),
      listPrintJobRecords(env),
      listMaterials(env),
    ]);
    const confirmed = orders.filter((order) => order.state === "sale");
    const productIds = [...new Set(confirmed.flatMap((order) => order.lines.map((line) => line.productId)))];
    const [bom, products] = await Promise.all([readBomLines(env, productIds), readProducts(env, productIds)]);
    const materialById = new Map(materials.map((material) => [material.id, material]));
    const context = await loadViewContext(
      env,
      [
        ...purchaseOrders.flatMap((record) => (record.salesOrderId === null ? [] : [record.salesOrderId])),
        ...printJobs.flatMap((record) => record.lines.map((line) => line.salesOrderId)),
      ],
      printJobs.flatMap((record) => record.lines.map((line) => line.productId)),
      [
        ...purchaseOrders.flatMap((record) =>
          record.lines.flatMap((line) => (line.salesOrderLineId === null ? [] : [line.salesOrderLineId])),
        ),
        ...printJobs.flatMap((record) => record.lines.map((line) => line.salesOrderLineId)),
      ],
    );

    const purchased = new Set(
      purchaseOrders.flatMap((record) =>
        record.state !== "cancel" && record.salesOrderId !== null ? [record.salesOrderId] : [],
      ),
    );
    const needs = confirmed.flatMap((order) => {
      if (purchased.has(order.id)) return [];
      const suggestion = suggestLines(order.lines, bom, materialById);
      if (suggestion.blockedBy === null && suggestion.lines.length === 0) return [];
      return [
        {
          kind: "need" as const,
          createdAt: order.createdAt,
          salesOrder: orderHead(order),
          blockedBy: suggestion.blockedBy,
          lines: suggestion.lines,
        },
      ];
    });
    const active = purchaseOrders.filter((record) => ACTIVE_PURCHASE_STATES.includes(record.state));
    const orderPurchases = active
      .filter((record) => record.origin === "order")
      .map((record) => ({ kind: "purchase_order" as const, createdAt: record.createdAt.toISOString(), order: purchaseOrderView(record, context) }));
    const stockOrders = active.filter((record) => record.origin === "stock").map((record) => purchaseOrderView(record, context));

    const sent = await sentMicrosBySalesLine(env, printJobs);
    const silkLines = confirmed.flatMap((order) =>
      order.lines.flatMap((line) => {
        if (!isSilkLine(line)) return [];
        const remaining = line.quantityMicros - (sent.get(line.id) ?? 0);
        if (remaining <= 0) return [];
        const unitPrice = line.productGroup === "tui_ngcs" ? (products.get(line.productId)?.silkPrintPrice ?? null) : null;
        return [
          {
            kind: "order_line" as const,
            createdAt: order.createdAt,
            salesOrder: orderHead(order),
            salesOrderLineId: line.id,
            productId: line.productId,
            productName: line.productName,
            productGroup: line.productGroup,
            unit: printUnitOf(line),
            quantity: toQuantity(remaining),
            unitPrice,
            lineAmount: unitPrice === null ? null : lineAmount(remaining, unitPrice),
          },
        ];
      }),
    );
    const silkJobs = printJobs
      .filter((record) => ACTIVE_PRINT_JOB_STATES.includes(record.state))
      .map((record) => ({ kind: "print_job" as const, createdAt: record.createdAt.toISOString(), printJob: printJobView(record, context) }));

    const newestFirst = <T extends { createdAt: string }>(rows: T[]): T[] =>
      rows.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    return json(
      {
        orderQueue: newestFirst([...needs, ...orderPurchases]),
        silkOrders: newestFirst([...silkLines, ...silkJobs]),
        stockOrders,
      },
      200,
    );
  });
}
