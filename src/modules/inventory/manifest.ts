export const manifest = {
  name: "inventory",
  depends: ["platform", "access", "catalog", "supply"],
  ownedTables: ["stock_adjustment", "stock_min_stock"],
  docPath: "docs/business/supply.md",
} as const;
