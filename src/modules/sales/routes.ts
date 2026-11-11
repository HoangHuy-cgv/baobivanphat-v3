import { passwordGuard } from "../access/public.ts";
import type { ApiGateEntry, ApiRoute } from "../platform/public.ts";
import { routeParam } from "../platform/public.ts";
import { cancelConfirmed, cancelDraft } from "./service/cancel.ts";
import { confirmOrder } from "./service/confirm.ts";
import {
  attachDesignFile,
  getOrderWorkspace,
  noteOrderPurchase,
  orderHistory,
  salesOptions,
  selectOrderRoute,
  toggleOrderInvoiced,
} from "./service/extras.ts";
import { createOrder, getOrder, listOrders } from "./service/orders.ts";
import {
  cancelQuotation,
  convertQuotation,
  createQuotation,
  getQuotation,
  listQuotations,
  priceQuotation,
  quotationHistory,
  rejectQuotation,
  updateQuotation,
} from "./service/quotations.ts";
import { updateOrder } from "./service/update.ts";

export const gates: ApiGateEntry[] = [{ path: "/api/sales/*", handler: passwordGuard }];

export const routes: ApiRoute[] = [
  { method: "GET", path: "/api/sales/options", handler: (c) => salesOptions(c.env, c.req.raw) },

  { method: "GET", path: "/api/sales/quotations", handler: (c) => listQuotations(c.env, c.req.raw) },
  { method: "POST", path: "/api/sales/quotations", handler: (c) => createQuotation(c.env, c.req.raw) },
  {
    method: "GET",
    path: "/api/sales/quotations/:id",
    handler: (c) => getQuotation(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "PATCH",
    path: "/api/sales/quotations/:id",
    handler: (c) => updateQuotation(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/quotations/:id/price",
    handler: (c) => priceQuotation(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/quotations/:id/reject",
    handler: (c) => rejectQuotation(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/quotations/:id/cancel",
    handler: (c) => cancelQuotation(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/quotations/:id/convert",
    handler: (c) => convertQuotation(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/sales/quotations/:id/history",
    handler: (c) => quotationHistory(c.env, c.req.raw, routeParam(c, "id")),
  },

  { method: "GET", path: "/api/sales/orders", handler: (c) => listOrders(c.env, c.req.raw) },
  { method: "POST", path: "/api/sales/orders", handler: (c) => createOrder(c.env, c.req.raw) },
  {
    method: "GET",
    path: "/api/sales/orders/:id",
    handler: (c) => getOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/sales/orders/:id/workspace",
    handler: (c) => getOrderWorkspace(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "PATCH",
    path: "/api/sales/orders/:id",
    handler: (c) => updateOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/confirm",
    handler: (c) => confirmOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/route",
    handler: (c) => selectOrderRoute(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/invoiced",
    handler: (c) => toggleOrderInvoiced(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/cancel-draft",
    handler: (c) => cancelDraft(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/cancel",
    handler: (c) => cancelConfirmed(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/design-file",
    handler: (c) => attachDesignFile(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/sales/orders/:id/history",
    handler: (c) => orderHistory(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/note-purchase",
    handler: (c) => noteOrderPurchase(c.env, c.req.raw, routeParam(c, "id")),
  },
];
