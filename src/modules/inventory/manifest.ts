export const manifest = {
  name: "inventory",
  depends: ["platform", "access", "catalog", "supply"],
  ownedTables: ["stock_adjustment", "stock_min_stock"],
  docPath: "docs/tech/inventory-api.md",
} as const;
