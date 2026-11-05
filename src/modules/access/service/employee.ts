import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { readSession } from "../../platform/public.ts";
import { EmployeeRoleError, assignEmployeeRole as resolveEmployeeRole } from "../model/employee-role.ts";
import { ACTION_MATRIX, can, type ActionCode } from "../model/permissions.ts";
import {
  ROLE_LABEL,
  SCREEN_ACCESS,
  SCREEN_CODES,
  type Role,
} from "../model/roles.ts";
import { employee } from "../schema.ts";
import { isPhoneLocked } from "./attempt.ts";

export type EmployeeRef = { id: string; name: string; shortName: string; role: Role };

export type EmployeeWithLockout = {
  id: string;
  code: string;
  name: string;
  shortName: string;
  phone: string;
  role: Role;
  status: string;
  isLocked: boolean;
};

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
  const screens = SCREEN_CODES.filter((screen) =>
    (SCREEN_ACCESS[screen] as readonly Role[]).includes(row.role),
  );
  const actions = (Object.keys(ACTION_MATRIX) as ActionCode[]).filter(
    (action) => can(row.role, action) === "allow",
  );
  return json(
    {
      employee: {
        short_name: row.shortName,
        role: row.role,
        roleLabel: ROLE_LABEL[row.role],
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
  return row ?? null;
}

export async function listSalespeople(env: Env): Promise<{ id: string; name: string }[]> {
  return dbFor(env)
    .select({ id: employee.id, name: employee.name })
    .from(employee)
    .where(and(eq(employee.role, "sales"), eq(employee.status, "active")))
    .orderBy(employee.name);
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

export async function assignEmployeeRole(
  env: Env,
  employeeId: string,
  requested: readonly Role[],
): Promise<Response> {
  const db = dbFor(env);
  const row = await db
    .select({ id: employee.id, role: employee.role })
    .from(employee)
    .where(eq(employee.id, employeeId))
    .get();
  if (!row) return json({ error: "employee_not_found" }, 404);
  try {
    const next = resolveEmployeeRole(row.role, requested);
    if (next !== row.role) return json({ error: "second_role" }, 400);
  } catch (error) {
    if (error instanceof EmployeeRoleError) return json({ error: error.code }, 400);
    throw error;
  }
  return json({ employee: { id: row.id, role: row.role } }, 200);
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
  if (can(actorRow.role, UNLOCK_ACTION) !== "allow") {
    return json({ error: "no_permission", action: UNLOCK_ACTION }, 403);
  }
  const employees = await listEmployeesWithLockout(env);
  return json({ employees }, 200);
}
