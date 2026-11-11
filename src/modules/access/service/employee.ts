import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { readSession } from "../../platform/public.ts";
import { ACTION_MATRIX, can, type ActionCode } from "../model/permissions.ts";
import {
  parseRoleCode,
  ROLE_LABEL,
  SCREEN_ACCESS,
  SCREEN_CODES,
  type Role,
} from "../model/roles.ts";
import { maySeeEmployees } from "./employee-master.ts";
import { employee } from "../schema.ts";
import { parseEmployeeStatus, type EmployeeWithLockout } from "../model/employee.ts";
import { isPhoneLocked } from "./attempt.ts";

export type EmployeeRef = { id: string; name: string; shortName: string; role: Role };


const UNLOCK_ACTION: ActionCode = "unlock_locked_account";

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
  const role = parseRoleCode(row.role);
  const screens = SCREEN_CODES.filter((screen) =>
    (SCREEN_ACCESS[screen] as readonly Role[]).includes(role),
  );
  const actions = (Object.keys(ACTION_MATRIX) as ActionCode[]).filter(
    (action) => can(role, action) === "allow",
  );
  return json(
    {
      employee: {
        short_name: row.shortName,
        role,
        roleLabel: ROLE_LABEL[role],
      },
      screens,
      actions,
    },
    200,
  );
}

export async function readEmployee(env: Env, userId: string): Promise<EmployeeRef | null> {
  const row = await dbFor(env)
    .select({
      id: employee.id,
      name: employee.name,
      shortName: employee.shortName,
      role: employee.role,
    })
    .from(employee)
    .where(eq(employee.userId, userId))
    .get();
  if (row === undefined) return null;
  return { ...row, role: parseRoleCode(row.role) };
}

export async function listSalespeople(env: Env): Promise<{ id: string; name: string }[]> {
  return dbFor(env)
    .select({ id: employee.id, name: employee.name })
    .from(employee)
    .where(and(eq(employee.role, "sales"), eq(employee.status, "active")))
    .orderBy(employee.name);
}

export async function listEmployeeNames(env: Env): Promise<{ id: string; name: string }[]> {
  return dbFor(env).select({ id: employee.id, name: employee.name }).from(employee).orderBy(employee.name);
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
  if (can(parseRoleCode(row.role), action as ActionCode) === "allow") {
    return json({ ok: true, action }, 200);
  }
  return json({ error: "no_permission", action }, 403);
}

export async function listEmployeesWithLockout(env: Env): Promise<EmployeeWithLockout[]> {
  const rows = await dbFor(env)
    .select({
      id: employee.id,
      code: employee.code,
      name: employee.name,
      shortName: employee.shortName,
      phone: employee.phone,
      role: employee.role,
      status: employee.status,
    })
    .from(employee)
    .orderBy(employee.name);

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      status: parseEmployeeStatus(row.status),
      role: parseRoleCode(row.role),
      isLocked: await isPhoneLocked(env, row.phone),
    })),
  );
}

export async function listEmployees(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return unauthorized();
  const db = dbFor(env);
  const actorRow = await db
    .select({ role: employee.role })
    .from(employee)
    .where(eq(employee.userId, actor.userId))
    .get();
  if (!actorRow) return unauthorized();
  if (!maySeeEmployees(parseRoleCode(actorRow.role))) {
    return json({ error: "no_permission", action: UNLOCK_ACTION }, 403);
  }
  const employees = await listEmployeesWithLockout(env);
  return json({ employees }, 200);
}
