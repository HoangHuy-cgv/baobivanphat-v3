import { Hono } from "hono";

import type { ApiGateEntry, ApiRoute, Env } from "../src/modules/platform/public.ts";

export type ModuleRoutes = { gates?: ApiGateEntry[]; routes?: ApiRoute[] };

const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["strict-transport-security", "max-age=31536000; includeSubDomains"],
  ["x-content-type-options", "nosniff"],
  ["x-frame-options", "DENY"],
  ["referrer-policy", "strict-origin-when-cross-origin"],
  ["permissions-policy", "camera=(), microphone=(), geolocation=()"],
  [
    "content-security-policy",
    "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  ],
];

export function setSecurityHeaders(headers: Headers): void {
  for (const [name, value] of SECURITY_HEADERS) {
    if (!headers.has(name)) headers.set(name, value);
  }
}

function withSecurityHeaders(response: Response): Response {
  try {
    setSecurityHeaders(response.headers);
    return response;
  } catch {
    const headers = new Headers(response.headers);
    setSecurityHeaders(headers);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

export function createApp(modules: ModuleRoutes[]) {
  const app = new Hono<{ Bindings: Env }>();
  app.use(async (context, next) => {
    await next();
    context.res = withSecurityHeaders(context.res);
  });
  app.onError((error, context) => {
    if (typeof error === "object" && error !== null && "getResponse" in error) {
      const raw = (error as { getResponse: () => Response }).getResponse();
      return withSecurityHeaders(context.newResponse(raw.body, raw));
    }
    console.error(error);
    return withSecurityHeaders(context.text("Internal Server Error", 500));
  });
  for (const module of modules) {
    for (const gate of module.gates ?? []) app.use(gate.path, gate.handler);
    for (const route of module.routes ?? []) app.on(route.method, route.path, route.handler);
  }
  return app;
}
