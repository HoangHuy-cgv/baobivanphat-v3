import { seedEmployees } from "../access/public.ts";
import { resetCashDocuments } from "../cash/public.ts";
import { resetPrintToolMaster, resetProductMaster, seedPrintToolBaseline } from "../catalog/public.ts";
import { resetInventoryDocuments } from "../inventory/public.ts";
import type { ApiRoute } from "../platform/public.ts";
import { hasImportMarker } from "../platform/public.ts";
import { resetStockLedgerEntries, resetSupplierDocuments } from "../supply/public.ts";

export const routes: ApiRoute[] = [
  {
    method: "POST",
    path: "/api/dev/seed",
    access: "public",
    handler: async (c) => {
      if (await hasImportMarker(c.env)) return c.json({ error: "real_data_present" }, 409);
      const seedKey = c.env.DEV_SEED_KEY;
      if (!seedKey) return c.notFound();
      if (c.req.header("x-seed-key") !== seedKey) return c.json({ error: "forbidden" }, 403);
      const stockLedgerEntriesCleared = await resetStockLedgerEntries(c.env);
      const cashDocumentsCleared = await resetCashDocuments(c.env);
      const inventoryDocumentsCleared = await resetInventoryDocuments(c.env);
      const productsCleared = await resetProductMaster(c.env);
      const printToolsCleared = await resetPrintToolMaster(c.env);
      const printToolsSeeded = await seedPrintToolBaseline(c.env);
      const supplierDocumentsCleared = await resetSupplierDocuments(c.env);
      const seeded = await seedEmployees(c.env);
      const body = (await seeded.json()) as { created: number };
      return c.json(
        {
          created: body.created,
          stockLedgerEntriesCleared,
          cashDocumentsCleared,
          inventoryDocumentsCleared,
          productsCleared,
          printToolsCleared,
          printToolsSeeded,
          supplierDocumentsCleared,
        },
        200,
      );
    },
  },
];
