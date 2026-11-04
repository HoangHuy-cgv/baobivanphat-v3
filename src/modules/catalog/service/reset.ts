import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { product } from "../schema.ts";

export async function resetProductMaster(env: Env): Promise<number> {
  const db = drizzle(env.DB, { schema: { product } });
  const rows = await db.select({ id: product.id }).from(product).all();
  if (rows.length > 0) await db.delete(product).run();
  return rows.length;
}
