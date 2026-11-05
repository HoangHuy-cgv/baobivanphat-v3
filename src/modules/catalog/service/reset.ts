import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { printTool, product, productComponent } from "../schema.ts";

export async function resetProductMaster(env: Env): Promise<number> {
  const db = drizzle(env.DB, { schema: { product, productComponent } });
  const rows = await db.select({ id: product.id }).from(product).all();
  if (rows.length > 0) await db.delete(product).run();
  await db.delete(productComponent).run();
  return rows.length;
}

export async function resetPrintToolMaster(env: Env): Promise<number> {
  const db = drizzle(env.DB, { schema: { printTool } });
  const rows = await db.select({ id: printTool.id }).from(printTool).all();
  if (rows.length > 0) await db.delete(printTool).run();
  return rows.length;
}
