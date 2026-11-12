import type { Context, Next } from "hono";

import type { Env } from "./service/auth.ts";

export type ApiMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export type ApiContext = Context<{ Bindings: Env }>;

export type ApiHandler = (context: ApiContext) => Response | Promise<Response>;

export type ApiGate = (context: ApiContext, next: Next) => Promise<Response | void>;

export type RouteAccess = "public" | "authenticated" | "employee";

// #route-access: every route declares its auth tier so tsc rejects unannotated endpoints.
export type ApiRoute = { method: ApiMethod; path: string; access: RouteAccess; handler: ApiHandler };

export type ApiGateEntry = { path: string; handler: ApiGate };

export function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function unauthorizedResponse(): Response {
  return jsonResponse({ error: "unauthorized" }, 401);
}

export function forbiddenResponse(): Response {
  return jsonResponse({ error: "no_permission" }, 403);
}

export async function readRequestJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function routeParam(context: ApiContext, name: string): string {
  const value = context.req.param(name);
  if (value === undefined) throw new Error(`route ${context.req.path} carries no "${name}" parameter`);
  return value;
}
