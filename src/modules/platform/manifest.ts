export const manifest = {
  name: "platform",
  depends: [],
  ownedTables: [
    "user",
    "session",
    "account",
    "verification",
    "code_allocation",
    "change_log",
    "import_marker",
    "vat_rate_period",
  ],
  docPath: "docs/business/glossary.md",
} as const;
