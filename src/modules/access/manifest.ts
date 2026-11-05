export const manifest = {
  name: "access",
  depends: ["platform"],
  ownedTables: ["employee", "sign_in_attempt"],
  docPath: "docs/business/roles.md",
} as const;
