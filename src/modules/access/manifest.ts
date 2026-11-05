import { ROLE_CODES } from "./model/roles.ts";

export const manifest = {
  name: "access",
  depends: ["platform"],
  ownedTables: ["employee", "sign_in_attempt"],
  routes: [
    "POST /api/auth/sign-in/phone-number",
    "POST /api/auth/change-password",
    "GET /api/access/me",
    "GET /api/access/employees",
    "POST /api/access/check-action",
    "POST /api/access/unlock",
    "POST /api/dev/seed",
  ],
  roles: ROLE_CODES,
  docPath: "docs/business/roles.md",
} as const;
