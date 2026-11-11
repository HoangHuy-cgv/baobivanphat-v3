import { flag, listOf, nullable, obj, oneOf, readJson, text } from "../../platform/public.ts";

import { EMPLOYEE_STATUSES, type EmployeeWithLockout } from "../model/employee.ts";
import { ROLE_CODES } from "../model/roles.ts";

export const EMPLOYEES_ROUTE = "/api/access/employees";

const decodeEmployee = obj<EmployeeWithLockout>({
  id: text,
  code: text,
  name: text,
  fullName: nullable(text),
  phone: text,
  role: oneOf(ROLE_CODES),
  status: oneOf(EMPLOYEE_STATUSES),
  isLocked: flag,
});

const decodeEmployees = obj<{ employees: EmployeeWithLockout[] }>({
  employees: listOf(decodeEmployee),
});

export async function loadEmployees(): Promise<EmployeeWithLockout[]> {
  const response = await fetch(EMPLOYEES_ROUTE, { credentials: "include" });
  const body = await readJson(response, decodeEmployees);
  return body.employees;
}
