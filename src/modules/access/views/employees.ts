import type { EmployeeWithLockout } from "../model/employee.ts";

export const EMPLOYEES_ROUTE = "/api/access/employees";

export async function loadEmployees(): Promise<EmployeeWithLockout[]> {
  const response = await fetch(EMPLOYEES_ROUTE, { credentials: "include" });
  if (!response.ok) return [];
  const body = (await response.json()) as { employees?: EmployeeWithLockout[] };
  return body.employees ?? [];
}
