export const manifest = {
  name: "sales",
  depends: ["platform", "access", "catalog"],
  ownedTables: ["sales_order", "sales_order_line", "sales_quantity_lock"],
  docPath: "docs/business/flow.md",
} as const;
