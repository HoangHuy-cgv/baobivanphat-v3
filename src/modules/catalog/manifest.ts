const ROLES = [
  "director",
  "workshop_manager",
  "accountant",
  "sales",
  "warehouse",
  "technician",
] as const;

export const manifest = {
  name: "catalog",
  depends: ["platform", "access"],
  ownedTables: ["customer"],
  routes: [
    "GET /api/catalog/customers",
    "POST /api/catalog/customers",
    "PATCH /api/catalog/customers/:id",
    "POST /api/catalog/customers/:id/deactivate",
    "GET /api/catalog/customers/:id/history",
  ],
  roles: ROLES,
  docPath: "docs/business/catalog.md",
} as const;
