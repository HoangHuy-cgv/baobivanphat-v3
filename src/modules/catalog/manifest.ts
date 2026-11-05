export const manifest = {
  name: "catalog",
  depends: ["platform", "access"],
  ownedTables: ["partner", "material", "product", "product_component", "print_tool"],
  docPath: "docs/business/catalog.md",
} as const;
