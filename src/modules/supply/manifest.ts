export const manifest = {
  name: "supply",
  depends: ["platform"],
  ownedTables: [
    "purchase_order",
    "purchase_order_line",
    "receipt",
    "receipt_line",
    "print_job",
    "print_job_line",
    "stock_ledger_entry",
  ],
  docPath: "docs/business/supply.md",
} as const;
