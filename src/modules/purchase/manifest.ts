export const manifest = {
  name: "purchase",
  depends: ["platform", "access", "catalog", "cash", "sales", "supply"],
  ownedTables: [],
  docPath: "docs/business/supply.md",
} as const;
