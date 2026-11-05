import type { Role } from "./roles.ts";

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
