import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { isLocked, parseOutcome } from "../model/lockout.ts";
import { employee, signInAttempt } from "../schema.ts";

const RECENT_ATTEMPT_LIMIT = 6;

export function accessDb(env: Env) {
  return drizzle(env.DB, { schema: { employee, signInAttempt } });
}

export async function isPhoneLocked(env: Env, phone: string): Promise<boolean> {
  const recent = await accessDb(env)
    .select({ outcome: signInAttempt.outcome })
    .from(signInAttempt)
    .where(eq(signInAttempt.phone, phone))
    .orderBy(desc(signInAttempt.id))
    .limit(RECENT_ATTEMPT_LIMIT);
  return isLocked(recent.map((row) => parseOutcome(row.outcome)));
}
