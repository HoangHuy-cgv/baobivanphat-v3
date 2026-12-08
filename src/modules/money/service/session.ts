import {
  can,
  resolveEmployeeSession,
  type ActionCode,
  type EmployeeSession,
} from "../../access/public.ts";
import { readRequestJson as readJson } from "../../platform/public.ts";

export {
  forbiddenResponse as forbidden,
  jsonResponse as json,
  unauthorizedResponse as unauthorized,
} from "../../platform/public.ts";

type MoneySession = EmployeeSession;
export const sessionFor = resolveEmployeeSession;

export function permissionLevel(session: MoneySession, action: ActionCode) {
  return can(session.role, action);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function jsonRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== "object") return null;
  return { ...value };
}

export async function readJsonRecord(
  request: Request,
): Promise<Record<string, unknown> | null> {
  return jsonRecord(await readJson(request));
}
