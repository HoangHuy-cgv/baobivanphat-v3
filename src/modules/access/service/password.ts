import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Actor, ApiGate, Env } from "../../platform/public.ts";
import {
  jsonResponse,
  MIN_PASSWORD_LENGTH,
  readSession,
  recordChange,
} from "../../platform/public.ts";
import { employee } from "../schema.ts";

const MUST_CHANGE_PASSWORD = "must_change_password";

export const WEAK_PASSWORD = "weak_password";

export function passwordTooWeak(password: unknown): boolean {
  return typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH;
}

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { employee } });
}

async function refuseUntilPasswordChanged(
  env: Env,
  request: Request,
): Promise<Response | null> {
  const actor = await readSession(env, request);
  if (!actor) return null;
  const row = await dbFor(env)
    .select({
      mustChangePassword: employee.mustChangePassword,
      status: employee.status,
    })
    .from(employee)
    .where(eq(employee.userId, actor.userId))
    .get();
  if (row && row.status !== "active") {
    return jsonResponse({ error: "inactive_employee" }, 403);
  }
  if (!row?.mustChangePassword) return null;
  return jsonResponse({ error: MUST_CHANGE_PASSWORD }, 409);
}

export const passwordGuard: ApiGate = async (context, next) => {
  const refused = await refuseUntilPasswordChanged(
    context.env,
    context.req.raw,
  );
  if (refused) return refused;
  await next();
  return;
};

export async function clearPasswordChangeRequired(
  env: Env,
  userId: string,
  actor: Actor | null = null,
): Promise<void> {
  const row = await dbFor(env)
    .select({
      id: employee.id,
      mustChangePassword: employee.mustChangePassword,
    })
    .from(employee)
    .where(eq(employee.userId, userId))
    .get();
  if (!row || !row.mustChangePassword) return;
  await dbFor(env)
    .update(employee)
    .set({ mustChangePassword: false })
    .where(eq(employee.userId, userId));
  await recordChange(env, actor, {
    entity: "employee",
    entityId: row.id,
    field: "must_change_password",
    before: "true",
    after: "false",
  });
}
