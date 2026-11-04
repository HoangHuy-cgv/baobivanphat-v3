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
  ownedTables: ["partner", "material", "product", "product_component"],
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
    "GET /api/catalog/products",
    "POST /api/catalog/products",
    "PATCH /api/catalog/products/:id",
    "GET /api/catalog/products/:id/history",
    "GET /api/catalog/products/:id/bom",
    "POST /api/catalog/products/:id/bom",
    "PATCH /api/catalog/products/:id/bom/:version",
  ],
  roles: ROLES,
  docPath: "docs/business/catalog.md",
} as const;
