import type { ApiGateEntry, ApiRoute } from "../platform/public.ts";
import { handleAuth, readSession, routeParam } from "../platform/public.ts";
import { openDevSession } from "./service/dev-session.ts";
import { checkAction, listEmployees, readMe } from "./service/employee.ts";
import {
  createEmployeeMaster,
  deactivateEmployeeMaster,
  employeeHistory,
  updateEmployeeRole,
} from "./service/employee-master.ts";
import { clearPasswordChangeRequired, passwordGuard } from "./service/password.ts";
import { signIn } from "./service/sign-in.ts";
import { unlockAccount } from "./service/unlock.ts";

export const gates: ApiGateEntry[] = [{ path: "/api/access/*", handler: passwordGuard }];

export const routes: ApiRoute[] = [
  {
    method: "POST",
    path: "/api/auth/sign-in/phone-number",
    handler: (c) => signIn(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/auth/change-password",
    handler: async (c) => {
      const actor = await readSession(c.env, c.req.raw);
      const response = await handleAuth(c.env, c.req.raw);
      if (response.ok && actor) await clearPasswordChangeRequired(c.env, actor.userId);
      return response;
    },
  },
  { method: "GET", path: "/api/access/me", handler: (c) => readMe(c.env, c.req.raw) },
  {
    method: "POST",
    path: "/api/dev/session",
    handler: (c) => openDevSession(c.env, c.req.raw),
  },
  { method: "GET", path: "/api/access/employees", handler: (c) => listEmployees(c.env, c.req.raw) },
  { method: "POST", path: "/api/access/employees", handler: (c) => createEmployeeMaster(c.env, c.req.raw) },
  {
    method: "PATCH",
    path: "/api/access/employees/:id",
    handler: (c) => updateEmployeeRole(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/access/employees/:id/deactivate",
    handler: (c) => deactivateEmployeeMaster(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "GET",
    path: "/api/access/employees/:id/history",
    handler: (c) => employeeHistory(c.env, c.req.raw, routeParam(c, "id")),
  },
  { method: "POST", path: "/api/access/check-action", handler: (c) => checkAction(c.env, c.req.raw) },
  { method: "POST", path: "/api/access/unlock", handler: (c) => unlockAccount(c.env, c.req.raw) },
];
