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
  ],
  docPath: "docs/business/glossary.md",
} as const;
