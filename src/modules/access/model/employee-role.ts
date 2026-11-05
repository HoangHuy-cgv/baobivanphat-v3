import type { Role } from "./roles.ts";

export type EmployeeRoleErrorCode = "second_role";

export class EmployeeRoleError extends Error {
  readonly code: EmployeeRoleErrorCode;

  constructor(code: EmployeeRoleErrorCode, message: string) {
    super(message);
    this.name = "EmployeeRoleError";
    this.code = code;
  }
}

export function assignEmployeeRole(held: Role | null, requested: readonly Role[]): Role | null {
  const next = new Set<Role>();
  if (held !== null) next.add(held);
  for (const role of requested) next.add(role);
  if (next.size > 1) {
    throw new EmployeeRoleError("second_role", "one employee holds at most one role");
  }
  if (next.size === 0) return null;
  return [...next][0] ?? null;
}
