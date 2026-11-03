import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { readSession } from "../../platform/public.ts";
import { ACTION_MATRIX, can, type ActionCode } from "../model/permissions.ts";
import {
  ROLE_LABEL,
  SCREEN_ACCESS,
  SCREEN_CODES,
  type Role,
} from "../model/roles.ts";
import { employee } from "../schema.ts";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { employee } });
}

export async function readMe(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return unauthorized();
  const row = await dbFor(env)
    .select()
    .from(employee)
    .where(eq(employee.userId, actor.userId))
    .get();
  if (!row) return unauthorized();
  const screens = SCREEN_CODES.filter((screen) =>
    (SCREEN_ACCESS[screen] as readonly Role[]).includes(row.role),
  );
  const actions = (Object.keys(ACTION_MATRIX) as ActionCode[]).filter(
    (action) => can(row.role, action) === "allow",
  );
  return json(
    {
      employee: {
        code: row.code,
        name: row.name,
        role: row.role,
        roleLabel: ROLE_LABEL[row.role],
      },
      screens,
      actions,
    },
    200,
  );
}

export async function checkAction(env: Env, request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const action =
    body !== null && typeof body === "object" && "action" in body ? body.action : null;
  if (typeof action !== "string" || !(action in ACTION_MATRIX)) {
    return json({ error: "unknown_action" }, 400);
  }
  const actor = await readSession(env, request);
  if (!actor) return unauthorized();
  const row = await dbFor(env)
    .select({ role: employee.role })
    .from(employee)
    .where(eq(employee.userId, actor.userId))
    .get();
  if (!row) return unauthorized();
  if (can(row.role, action as ActionCode) === "allow") {
    return json({ ok: true, action }, 200);
  }
  return json({ error: "no_permission", action }, 403);
}
