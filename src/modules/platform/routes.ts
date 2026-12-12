import type { ApiRoute } from "./route.ts";
import { jsonResponse } from "./route.ts";
import { handleAuth } from "./service/auth.ts";
import { handleClientError } from "./service/client-errors.ts";

function emailAuthClosed(): Response {
  return jsonResponse({ error: "not_found" }, 404);
}

export const routes: ApiRoute[] = [
  {
    method: "POST",
    path: "/api/auth/sign-in/email",
    access: "public",
    handler: emailAuthClosed,
  },
  {
    method: "POST",
    path: "/api/auth/sign-up/*",
    access: "public",
    handler: emailAuthClosed,
  },
  {
    method: "POST",
    path: "/api/auth/request-password-reset",
    access: "public",
    handler: emailAuthClosed,
  },
  {
    method: "POST",
    path: "/api/auth/reset-password",
    access: "public",
    handler: emailAuthClosed,
  },
  {
    method: "GET",
    path: "/api/auth/*",
    access: "public",
    handler: (c) => handleAuth(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/auth/*",
    access: "public",
    handler: (c) => handleAuth(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/client-errors",
    access: "public",
    handler: (c) => handleClientError(c.req.raw),
  },
];
