import type { CatalogIntentTable } from "../catalog-intent.ts";

export const employeeIntents: CatalogIntentTable = {
  unlock: {
    method: "POST",
    path: () => "/api/access/unlock",
    body: (form) => JSON.stringify({ phone: String(form.get("phone") ?? "") }),
  },
};
