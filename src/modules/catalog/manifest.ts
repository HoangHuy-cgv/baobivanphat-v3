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
  ownedTables: ["customer", "supplier", "material"],
  routes: [
    "GET /api/catalog/customers",
    "POST /api/catalog/customers",
    "PATCH /api/catalog/customers/:id",
    "POST /api/catalog/customers/:id/deactivate",
    "GET /api/catalog/customers/:id/history",
    "GET /api/catalog/suppliers",
    "POST /api/catalog/suppliers",
    "PATCH /api/catalog/suppliers/:id",
    "GET /api/catalog/suppliers/:id/history",
    "GET /api/catalog/materials",
    "POST /api/catalog/materials",
    "PATCH /api/catalog/materials/:id",
    "GET /api/catalog/materials/:id/history",
  ],
  roles: ROLES,
  docPath: "docs/business/catalog.md",
} as const;
