import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { stockAdjustment } from "../schema.ts";

export function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { stockAdjustment } });
}
