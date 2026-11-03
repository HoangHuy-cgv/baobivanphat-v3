export const manifest = {
  name: "platform",
  depends: [],
  ownedTables: ["user", "session", "account", "verification", "code_allocation", "change_log"],
  routes: ["/api/auth/*"],
  roles: [],
  docPath: "docs/business/platform.md",
} as const;
