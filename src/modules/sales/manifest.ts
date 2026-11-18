export const manifest = {
  name: "sales",
  depends: ["platform", "access", "catalog", "cash", "supply"],
  ownedTables: ["quotation", "quotation_line", "sales_order", "sales_order_line"],
  docPath: "docs/business/flow.md",
} as const;
