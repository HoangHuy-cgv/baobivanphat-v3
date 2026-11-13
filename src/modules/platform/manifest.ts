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
    "app_setting",
  ],
  docPath: "docs/business/glossary.md",
} as const;
