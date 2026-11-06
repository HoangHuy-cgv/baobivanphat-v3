import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { ApiGate, Env } from "../../platform/public.ts";
import { readSession } from "../../platform/public.ts";
import { employee } from "../schema.ts";

const MUST_CHANGE_PASSWORD = "must_change_password";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { employee } });
}

export async function refuseUntilPasswordChanged(
  env: Env,
  request: Request,
): Promise<Response | null> {
  const actor = await readSession(env, request);
  if (!actor) return null;
  const row = await dbFor(env)
    .select({ mustChangePassword: employee.mustChangePassword, status: employee.status })
    .from(employee)
    .where(eq(employee.userId, actor.userId))
    .get();
  if (row && row.status !== "active") {
    return new Response(JSON.stringify({ error: "inactive_employee" }), {
      status: 403,
      headers: { "content-type": "application/json" },
    });
  }
  if (!row?.mustChangePassword) return null;
  return new Response(JSON.stringify({ error: MUST_CHANGE_PASSWORD }), {
    status: 409,
    headers: { "content-type": "application/json" },
  });
}

export const passwordGuard: ApiGate = async (context, next) => {
  const refused = await refuseUntilPasswordChanged(context.env, context.req.raw);
  if (refused) return refused;
  await next();
};

export async function clearPasswordChangeRequired(env: Env, userId: string): Promise<void> {
  await dbFor(env)
    .update(employee)
    .set({ mustChangePassword: false })
    .where(eq(employee.userId, userId));
}
