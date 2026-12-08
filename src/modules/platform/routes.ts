import type { ApiRoute } from "./route.ts";
import { handleAuth } from "./service/auth.ts";
import { handleClientError } from "./service/client-errors.ts";

export const routes: ApiRoute[] = [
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
