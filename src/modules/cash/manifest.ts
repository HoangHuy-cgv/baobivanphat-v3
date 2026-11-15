export const manifest = {
  name: "cash",
  depends: ["platform"],
  ownedTables: ["cash_voucher", "cash_voucher_line", "cash_transfer", "blowing_month_close"],
  docPath: "docs/business/money.md",
} as const;
