import { Hono } from "hono";

import {
  checkAction,
  clearPasswordChangeRequired,
  listEmployees,
  readMe,
  refuseUntilPasswordChanged,
  seedEmployees,
  signIn,
  unlockAccount,
} from "../src/modules/access/public.ts";
import {
  createMaterialMaster,
  createPartnerMaster,
  createProductMaster,
  deactivatePartnerMaster,
  listMaterialMaster,
  listPartnerMaster,
  listProductBom,
  listProductMaster,
  materialHistory,
  partnerHistory,
  productHistory,
  refuseProductBomVersion,
  createPrintToolMaster,
  listPrintToolMaster,
  postPrintToolStock,
  printToolHistory,
  resetProductMaster,
  saveProductBom,
  updateMaterialMaster,
  updatePrintToolMaster,
  updatePartnerMaster,
  updateProductMaster,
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
app.get("/api/access/employees", (c) => listEmployees(c.env, c.req.raw));
app.post("/api/access/check-action", (c) => checkAction(c.env, c.req.raw));
app.post("/api/access/unlock", (c) => unlockAccount(c.env, c.req.raw));
app.use("/api/catalog/*", async (c, next) => {
  const refused = await refuseUntilPasswordChanged(c.env, c.req.raw);
  if (refused) return refused;
  await next();
});
app.get("/api/catalog/partners", (c) => listPartnerMaster(c.env, c.req.raw));
app.post("/api/catalog/partners", (c) => createPartnerMaster(c.env, c.req.raw));
app.patch("/api/catalog/partners/:id", (c) =>
  updatePartnerMaster(c.env, c.req.raw, c.req.param("id")),
);
app.post("/api/catalog/partners/:id/deactivate", (c) =>
  deactivatePartnerMaster(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/partners/:id/history", (c) =>
  partnerHistory(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/materials", (c) => listMaterialMaster(c.env, c.req.raw));
app.post("/api/catalog/materials", (c) => createMaterialMaster(c.env, c.req.raw));
app.patch("/api/catalog/materials/:id", (c) =>
  updateMaterialMaster(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/materials/:id/history", (c) =>
  materialHistory(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/products", (c) => listProductMaster(c.env, c.req.raw));
app.post("/api/catalog/products", (c) => createProductMaster(c.env, c.req.raw));
app.patch("/api/catalog/products/:id", (c) =>
  updateProductMaster(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/products/:id/history", (c) =>
  productHistory(c.env, c.req.raw, c.req.param("id")),
);
app.get("/api/catalog/products/:id/bom", (c) =>
  listProductBom(c.env, c.req.raw, c.req.param("id")),
);
app.post("/api/catalog/products/:id/bom", (c) =>
  saveProductBom(c.env, c.req.raw, c.req.param("id")),
);
app.patch("/api/catalog/products/:id/bom/:version", (c) =>
  refuseProductBomVersion(c.env, c.req.raw, c.req.param("id"), c.req.param("version")),
);
app.get("/api/catalog/print-tools", (c) => listPrintToolMaster(c.env, c.req.raw));
app.post("/api/catalog/print-tools", (c) => createPrintToolMaster(c.env, c.req.raw));
app.get("/api/catalog/print-tools/:id/history", (c) =>
  printToolHistory(c.env, c.req.raw, c.req.param("id")),
);
app.post("/api/catalog/print-tools/stock", (c) => postPrintToolStock(c.env, c.req.raw));
app.patch("/api/catalog/print-tools/:id", (c) =>
  updatePrintToolMaster(c.env, c.req.raw, c.req.param("id")),
);
app.post("/api/dev/seed", async (c) => {
  const seedKey = c.env.DEV_SEED_KEY;
  if (!seedKey) return c.notFound();
  if (c.req.header("x-seed-key") !== seedKey) return c.json({ error: "forbidden" }, 403);
  const cleared = await resetProductMaster(c.env);
  const seeded = await seedEmployees(c.env, c.req.raw);
  const body = (await seeded.json()) as { created: number };
  return c.json({ created: body.created, productsCleared: cleared }, 200);
});

export default app satisfies ExportedHandler<Env>;
