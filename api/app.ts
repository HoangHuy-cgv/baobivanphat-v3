import { Hono } from "hono";

import type { ApiGateEntry, ApiRoute, Env } from "../src/modules/platform/public.ts";

export type ModuleRoutes = { gates?: ApiGateEntry[]; routes?: ApiRoute[] };

export function createApp(modules: ModuleRoutes[]) {
  const app = new Hono<{ Bindings: Env }>();
  for (const module of modules) {
    for (const gate of module.gates ?? []) app.use(gate.path, gate.handler);
    for (const route of module.routes ?? []) app.on(route.method, route.path, route.handler);
  }
  return app;
}
