import {
  can,
  canOpenScreen,
  readEmployee,
  type ActionCode,
  type Role,
} from "../../access/public.ts";
import {
  readSession,
  type Actor,
  type Env,
} from "../../platform/public.ts";

export type SalesSession = { actor: Actor; role: Role; employeeId: string };

export function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

export function forbidden(): Response {
  return json({ error: "no_permission" }, 403);
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function sessionFor(env: Env, request: Request): Promise<SalesSession | null> {
  const actor = await readSession(env, request);
  if (!actor) return null;
  const employee = await readEmployee(env, actor.userId);
  if (!employee) return null;
  return { actor, role: employee.role, employeeId: employee.id };
}

export function mayOpen(role: Role): boolean {
  return canOpenScreen(role, "sales");
}

export function mayOpenQuotations(role: Role): boolean {
  return canOpenScreen(role, "quotations");
}

export function allowed(session: SalesSession, action: ActionCode): boolean {
  return mayOpen(session.role) && can(session.role, action) === "allow";
}

export function allowedOnQuotations(session: SalesSession, action: ActionCode): boolean {
  return mayOpenQuotations(session.role) && can(session.role, action) === "allow";
}
