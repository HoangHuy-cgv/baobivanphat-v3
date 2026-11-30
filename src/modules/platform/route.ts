import type { Context, Next } from "hono";

import type { Env } from "./service/auth.ts";

type ApiMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

type ApiContext = Context<{ Bindings: Env }>;

type ApiHandler = (context: ApiContext) => Response | Promise<Response>;

export type ApiGate = (context: ApiContext, next: Next) => Promise<Response | void>;

type RouteAccess = "public" | "authenticated" | "employee";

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

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const parsed = await readRequestJson(request);
  return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

export function routeParam(context: ApiContext, name: string): string {
  const value = context.req.param(name);
  if (value === undefined) throw new Error(`route ${context.req.path} carries no "${name}" parameter`);
  return value;
}
