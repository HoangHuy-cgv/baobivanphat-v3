import { passwordGuard, seedEmployees } from "../access/public.ts";
import type { ApiGateEntry, ApiRoute } from "../platform/public.ts";
import { count, hasImportMarker, obj, routeParam } from "../platform/public.ts";
import {
  createMaterialMaster,
  deactivateMaterialMaster,
  listMaterialMaster,
  materialHistory,
  updateMaterialMaster,
} from "./service/material.ts";
import {
  createPartnerMaster,
  deactivatePartnerMaster,
  listPartnerMaster,
  partnerHistory,
  updatePartnerMaster,
} from "./service/partners.ts";
import {
  createPrintToolMaster,
  listPrintToolMaster,
  postPrintToolStock,
  printToolHistory,
  updatePrintToolMaster,
} from "./service/print-tool.ts";
import {
  createProductMaster,
  deactivateProductMaster,
  listProductBom,
  listProductMaster,
  productHistory,
  saveProductBom,
  updateProductMaster,
} from "./service/products.ts";
import {
  resetPrintToolMaster,
  resetProductMaster,
  seedPrintToolBaseline,
} from "./service/reset.ts";

export const gates: ApiGateEntry[] = [{ path: "/api/catalog/*", handler: passwordGuard }];

const decodeSeedResult = obj({ created: count });

export const routes: ApiRoute[] = [
  { method: "GET", path: "/api/catalog/partners", handler: (c) => listPartnerMaster(c.env, c.req.raw) },
  { method: "POST", path: "/api/catalog/partners", handler: (c) => createPartnerMaster(c.env, c.req.raw) },
  {
    method: "PATCH",
    path: "/api/catalog/partners/:id",
    handler: (c) => updatePartnerMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/catalog/partners/:id/deactivate",
    handler: (c) => deactivatePartnerMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/catalog/partners/:id/history",
    handler: (c) => partnerHistory(c.env, c.req.raw, routeParam(c, "id")),
  },
  { method: "GET", path: "/api/catalog/materials", handler: (c) => listMaterialMaster(c.env, c.req.raw) },
  { method: "POST", path: "/api/catalog/materials", handler: (c) => createMaterialMaster(c.env, c.req.raw) },
  {
    method: "PATCH",
    path: "/api/catalog/materials/:id",
    handler: (c) => updateMaterialMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/catalog/materials/:id/deactivate",
    handler: (c) => deactivateMaterialMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/catalog/materials/:id/history",
    handler: (c) => materialHistory(c.env, c.req.raw, routeParam(c, "id")),
  },
  { method: "GET", path: "/api/catalog/products", handler: (c) => listProductMaster(c.env, c.req.raw) },
  { method: "POST", path: "/api/catalog/products", handler: (c) => createProductMaster(c.env, c.req.raw) },
  {
    method: "PATCH",
    path: "/api/catalog/products/:id",
    handler: (c) => updateProductMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/catalog/products/:id/deactivate",
    handler: (c) => deactivateProductMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/catalog/products/:id/history",
    handler: (c) => productHistory(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/catalog/products/:id/bom",
    handler: (c) => listProductBom(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/catalog/products/:id/bom",
    handler: (c) => saveProductBom(c.env, c.req.raw, routeParam(c, "id")),
  },
  { method: "GET", path: "/api/catalog/print-tools", handler: (c) => listPrintToolMaster(c.env, c.req.raw) },
  { method: "POST", path: "/api/catalog/print-tools", handler: (c) => createPrintToolMaster(c.env, c.req.raw) },
  {
    method: "GET",
    path: "/api/catalog/print-tools/:id/history",
    handler: (c) => printToolHistory(c.env, c.req.raw, routeParam(c, "id")),
  },
  { method: "POST", path: "/api/catalog/print-tools/stock", handler: (c) => postPrintToolStock(c.env, c.req.raw) },
  {
    method: "PATCH",
    path: "/api/catalog/print-tools/:id",
    handler: (c) => updatePrintToolMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/dev/seed",
    handler: async (c) => {
      if (await hasImportMarker(c.env)) return c.json({ error: "real_data_present" }, 409);
      const seedKey = c.env.DEV_SEED_KEY;
      if (!seedKey) return c.notFound();
      if (c.req.header("x-seed-key") !== seedKey) return c.json({ error: "forbidden" }, 403);
      const productsCleared = await resetProductMaster(c.env);
      const printToolsCleared = await resetPrintToolMaster(c.env);
      const printToolsSeeded = await seedPrintToolBaseline(c.env);
      const seeded = await seedEmployees(c.env, c.req.raw);
      const body = decodeSeedResult(await seeded.json());
      return c.json(
        { created: body.created, productsCleared, printToolsCleared, printToolsSeeded },
        200,
      );
    },
  },
];
