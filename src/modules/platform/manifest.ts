export const manifest = {
  name: "platform",
  depends: [],
  ownedTables: ["user", "session", "account", "verification"],
  routes: ["/api/auth/*"],
  roles: [],
  docPath: "docs/tech/stack.md",
} as const;
