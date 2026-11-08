import { eq } from "drizzle-orm";

import type { Env } from "../../platform/public.ts";
import { readSession } from "../../platform/public.ts";
import { can, type ActionCode } from "../model/permissions.ts";
import { parseRoleCode } from "../model/roles.ts";
import { employee, signInAttempt } from "../schema.ts";
import { accessDb, isPhoneLocked } from "./attempt.ts";

const UNLOCK_ACTION: ActionCode = "unlock_locked_account";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function readPhone(input: unknown): string | null {
  if (input === null || typeof input !== "object") return null;
  if (!("phone" in input) || typeof input.phone !== "string") return null;
  const phone = input.phone.trim();
  return phone === "" ? null : phone;
}

export async function unlockAccount(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return json({ error: "unauthorized" }, 401);
  const db = accessDb(env);
  const actorRow = await db
    .select({ role: employee.role })
    .from(employee)
    .where(eq(employee.userId, actor.userId))
    .get();
  if (!actorRow) return json({ error: "unauthorized" }, 401);
  if (can(parseRoleCode(actorRow.role), UNLOCK_ACTION) !== "allow") {
    return json({ error: "no_permission", action: UNLOCK_ACTION }, 403);
  }
  let parsed: unknown = null;
  try {
    parsed = await request.json();
  } catch {
    parsed = null;
  }
  const phone = readPhone(parsed);
  if (phone === null) return json({ error: "bad_request" }, 400);
  if (!(await isPhoneLocked(env, phone))) return json({ unlocked: false }, 200);
  const target = await db
    .select({ id: employee.id })
    .from(employee)
    .where(eq(employee.phone, phone))
    .get();
  await db.insert(signInAttempt).values({
    phone,
    employeeId: target?.id ?? null,
    outcome: "unlock",
    attemptedAt: new Date(),
  });
  return json({ unlocked: true }, 200);
}
