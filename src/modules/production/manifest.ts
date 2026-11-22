export const manifest = {
  name: "production",
  depends: ["platform", "access", "catalog", "sales", "supply"],
  ownedTables: [
    "work_order",
    "work_order_flag",
    "work_order_material",
    "work_order_issue",
    "work_order_stage",
    "work_order_step",
    "work_order_step_scrap",
  ],
  docPath: "docs/business/flow.md",
} as const;
