import { passwordGuard } from "../access/public.ts";
import type { ApiGateEntry, ApiRoute } from "../platform/public.ts";
import { routeParam } from "../platform/public.ts";
import { cancelConfirmed, cancelDraft } from "./service/cancel.ts";
import { confirmOrder, enterPrice, sendOrder } from "./service/confirm.ts";
import {
  attachDesignFile,
  lockQuantity,
  noteOrderPurchase,
  orderHistory,
  salesOptions,
} from "./service/extras.ts";
import { createOrder, getOrder, listOrders } from "./service/orders.ts";
import { updateOrder } from "./service/update.ts";

export const gates: ApiGateEntry[] = [{ path: "/api/sales/*", handler: passwordGuard }];

export const routes: ApiRoute[] = [
  { method: "GET", path: "/api/sales/orders", handler: (c) => listOrders(c.env, c.req.raw) },
  { method: "POST", path: "/api/sales/orders", handler: (c) => createOrder(c.env, c.req.raw) },
  { method: "GET", path: "/api/sales/options", handler: (c) => salesOptions(c.env, c.req.raw) },
  {
    method: "GET",
    path: "/api/sales/orders/:id",
    handler: (c) => getOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "PATCH",
    path: "/api/sales/orders/:id",
    handler: (c) => updateOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/send",
    handler: (c) => sendOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/price",
    handler: (c) => enterPrice(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/sales/orders/:id/confirm",
    handler: (c) => confirmOrder(c.env, c.req.raw, routeParam(c, "id")),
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
  {
    method: "POST",
    path: "/api/sales/lines/:lineId/lock",
    handler: (c) => lockQuantity(c.env, c.req.raw, routeParam(c, "lineId")),
  },
];
