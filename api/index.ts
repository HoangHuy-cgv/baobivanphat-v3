import { Hono } from "hono";

import {
  checkAction,
  clearPasswordChangeRequired,
  readMe,
  refuseUntilPasswordChanged,
  seedEmployees,
  signIn,
  unlockAccount,
} from "../src/modules/access/public.ts";
import {
  createCustomerMaster,
  createMaterialMaster,
  createSupplierMaster,
  customerHistory,
  deactivateCustomerMaster,
  listCustomerMaster,
  listMaterialMaster,
  listSupplierMaster,
  materialHistory,
  supplierHistory,
  updateCustomerMaster,
  updateMaterialMaster,
  updateSupplierMaster,
} from "../src/modules/catalog/public.ts";
import type { Env } from "../src/modules/platform/public.ts";
import { handleAuth, readSession } from "../src/modules/platform/public.ts";

const app = new Hono<{ Bindings: Env }>();

app.post("/api/auth/sign-in/phone-number", (c) => signIn(c.env, c.req.raw));
app.post("/api/auth/change-password", async (c) => {
  const actor = await readSession(c.env, c.req.raw);
  const response = await handleAuth(c.env, c.req.raw);
  if (response.ok && actor) await clearPasswordChangeRequired(c.env, actor.userId);
  return response;
});
app.on(["GET", "POST"], "/api/auth/*", (c) => handleAuth(c.env, c.req.raw));
app.use("/api/access/*", async (c, next) => {
  const refused = await refuseUntilPasswordChanged(c.env, c.req.raw);
  if (refused) return refused;
  await next();
});
app.get("/api/access/me", (c) => readMe(c.env, c.req.raw));
app.post("/api/access/check-action", (c) => checkAction(c.env, c.req.raw));
app.post("/api/access/unlock", (c) => unlockAccount(c.env, c.req.raw));
app.use("/api/catalog/*", async (c, next) => {
  const refused = await refuseUntilPasswordChanged(c.env, c.req.raw);
  if (refused) return refused;
  await next();
});
app.get("/api/catalog/customers", (c) => listCustomerMaster(c.env, c.req.raw));
app.post("/api/catalog/customers", (c) => createCustomerMaster(c.env, c.req.raw));
app.patch("/api/catalog/customers/:id", (c) =>
  updateCustomerMaster(c.env, c.req.raw, c.req.param("id")),
);
app.post("/api/catalog/customers/:id/deactivate", (c) =>
  deactivateCustomerMaster(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/customers/:id/history", (c) =>
  customerHistory(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/suppliers", (c) => listSupplierMaster(c.env, c.req.raw));
app.post("/api/catalog/suppliers", (c) => createSupplierMaster(c.env, c.req.raw));
app.patch("/api/catalog/suppliers/:id", (c) =>
  updateSupplierMaster(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/suppliers/:id/history", (c) =>
  supplierHistory(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/materials", (c) => listMaterialMaster(c.env, c.req.raw));
app.post("/api/catalog/materials", (c) => createMaterialMaster(c.env, c.req.raw));
app.patch("/api/catalog/materials/:id", (c) =>
  updateMaterialMaster(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/materials/:id/history", (c) =>
  materialHistory(c.env, c.req.raw, c.req.param("id")),
);
app.post("/api/dev/seed", (c) => {
  const seedKey = c.env.DEV_SEED_KEY;
  if (!seedKey) return c.notFound();
  if (c.req.header("x-seed-key") !== seedKey) return c.json({ error: "forbidden" }, 403);
  return seedEmployees(c.env, c.req.raw);
});

export default app satisfies ExportedHandler<Env>;
