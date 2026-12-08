import { createHash } from "node:crypto";
import path from "node:path";

import { baseUrl as defaultBaseUrl } from "./browser.mjs";

export const DEFAULT_DATABASE_NAME = "DB";

export function worktreeScope(root) {
  const resolved = path.resolve(root);
  return createHash("sha1").update(resolved).digest("hex").slice(0, 8);
}

export function resolveDatabaseName(options = {}) {
  const env = options.env ?? process.env;
  if (env.DB_NAME !== undefined && env.DB_NAME !== "") return env.DB_NAME;
  const scoped = options.worktree ?? env.DB_WORKTREE === "1";
  if (!scoped) return DEFAULT_DATABASE_NAME;
  const root = path.resolve(options.root ?? env.WORKTREE_ROOT ?? process.cwd());
  return `${DEFAULT_DATABASE_NAME}_${worktreeScope(root)}`;
}

export function describeTarget(options = {}) {
  const env = options.env ?? process.env;
  const baseUrl =
    options.baseUrl ??
    env.CONTROL_BASE_URL ??
    env.VERIFY_BASE_URL ??
    defaultBaseUrl;
  return { baseUrl, databaseName: resolveDatabaseName({ ...options, env }) };
}
