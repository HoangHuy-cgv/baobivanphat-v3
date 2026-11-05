import type { Context, Next } from "hono";

import type { Env } from "./service/auth.ts";

export type ApiMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type ApiContext = Context<{ Bindings: Env }>;

export type ApiHandler = (context: ApiContext) => Response | Promise<Response>;

export type ApiGate = (context: ApiContext, next: Next) => Promise<Response | void>;

export type ApiRoute = { method: ApiMethod; path: string; handler: ApiHandler };

export type ApiGateEntry = { path: string; handler: ApiGate };

export function routeParam(context: ApiContext, name: string): string {
  const value = context.req.param(name);
  if (value === undefined) throw new Error(`route ${context.req.path} carries no "${name}" parameter`);
  return value;
}
