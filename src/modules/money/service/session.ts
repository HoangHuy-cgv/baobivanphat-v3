import {
  can,
  resolveEmployeeSession,
  type ActionCode,
  type EmployeeSession,
} from "../../access/public.ts";

export {
  forbiddenResponse as forbidden,
  jsonResponse as json,
  readRequestJson as readJson,
  unauthorizedResponse as unauthorized,
} from "../../platform/public.ts";

export type MoneySession = EmployeeSession;
export const sessionFor = resolveEmployeeSession;

export function permissionLevel(session: MoneySession, action: ActionCode) {
  return can(session.role, action);
}
