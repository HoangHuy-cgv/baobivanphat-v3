import { Hono } from "hono";

import { checkAction, readMe, seedEmployees, signIn, unlockAccount } from "../src/modules/access/public.ts";
import type { Env } from "../src/modules/platform/public.ts";
import { handleAuth } from "../src/modules/platform/public.ts";

const app = new Hono<{ Bindings: Env }>();

app.post("/api/auth/sign-in/phone-number", (c) => signIn(c.env, c.req.raw));
app.on(["GET", "POST"], "/api/auth/*", (c) => handleAuth(c.env, c.req.raw));
app.get("/api/access/me", (c) => readMe(c.env, c.req.raw));
app.post("/api/access/check-action", (c) => checkAction(c.env, c.req.raw));
app.post("/api/access/unlock", (c) => unlockAccount(c.env, c.req.raw));
app.post("/api/dev/seed", (c) => {
  const seedKey = c.env.DEV_SEED_KEY;
  if (!seedKey) return c.notFound();
  if (c.req.header("x-seed-key") !== seedKey) return c.json({ error: "forbidden" }, 403);
  return seedEmployees(c.env, c.req.raw);
});

export default app satisfies ExportedHandler<Env>;
