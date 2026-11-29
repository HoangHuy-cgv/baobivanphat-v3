import { readSession, type Actor, type Env } from "../../platform/public.ts";
import type { Role } from "../model/roles.ts";
import { readEmployeeByUserId } from "./employee.ts";

export type EmployeeSession = { actor: Actor; role: Role; employeeId: string };

export async function resolveEmployeeSession(
  env: Env,
  request: Request,
): Promise<EmployeeSession | null> {
  const actor = await readSession(env, request);
  if (!actor) return null;
  const employee = await readEmployeeByUserId(env, actor.userId);
  if (!employee) return null;
  return { actor, role: employee.role, employeeId: employee.id };
}

export const __probeFail: any = 1;
