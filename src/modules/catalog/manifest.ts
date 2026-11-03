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
  ownedTables: ["partner", "material"],
  routes: [
    "GET /api/catalog/partners",
    "POST /api/catalog/partners",
    "PATCH /api/catalog/partners/:id",
    "POST /api/catalog/partners/:id/deactivate",
    "GET /api/catalog/partners/:id/history",
    "GET /api/catalog/materials",
    "POST /api/catalog/materials",
    "PATCH /api/catalog/materials/:id",
    "GET /api/catalog/materials/:id/history",
  ],
  roles: ROLES,
  docPath: "docs/business/catalog.md",
} as const;
