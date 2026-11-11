export const manifest = {
  name: "money",
  depends: ["platform", "access", "catalog"],
  ownedTables: ["cash_voucher", "cash_voucher_line"],
  docPath: "docs/business/money.md",
} as const;
