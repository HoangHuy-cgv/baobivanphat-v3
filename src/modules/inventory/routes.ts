import { passwordGuard } from "../access/public.ts";
import type { ApiGateEntry, ApiRoute } from "../platform/public.ts";
import { routeParam } from "../platform/public.ts";
import { adjustStock } from "./service/adjust.ts";
import { stockBalance } from "./service/balances.ts";
import { stockCard } from "./service/stock-card.ts";

export const gates: ApiGateEntry[] = [{ path: "/api/inventory/*", handler: passwordGuard }];

export const routes: ApiRoute[] = [
  {
    method: "GET",
    path: "/api/inventory/stock-balance",
    access: "employee",
    handler: (c) => stockBalance(c.env, c.req.raw),
  },
  {
    method: "GET",
    path: "/api/inventory/stock-card/:itemId",
    access: "employee",
    handler: (c) => stockCard(c.env, c.req.raw, routeParam(c, "itemId")),
  },
  {
    method: "POST",
    path: "/api/inventory/adjust",
    access: "employee",
    handler: (c) => adjustStock(c.env, c.req.raw),
  },
];
