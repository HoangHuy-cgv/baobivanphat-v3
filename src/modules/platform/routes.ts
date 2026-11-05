import type { ApiRoute } from "./route.ts";
import { handleAuth } from "./service/auth.ts";

export const routes: ApiRoute[] = [
  { method: "GET", path: "/api/auth/*", handler: (c) => handleAuth(c.env, c.req.raw) },
  { method: "POST", path: "/api/auth/*", handler: (c) => handleAuth(c.env, c.req.raw) },
];
