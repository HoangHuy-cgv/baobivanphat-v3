import { readdir } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const migrationsDirectory = path.join(root, "drizzle");
const explorerPath = "/cdn-cgi/local/explorer/api/d1/database";

/** Files under drizzle/, in the order they must be applied. */
export async function migrationFiles() {
  const files = await readdir(migrationsDirectory);
  return files.filter((file) => file.endsWith(".sql")).sort();
}

/** Names in `applied` that are not files yet, newest last. Pure, so a test can pin it. */
export function pendingNames(files, applied) {
  const done = new Set(applied);
  return files.filter((file) => !done.has(file));
}

/** The local D1 uuid, or null when this instance exposes no database explorer. */
export async function databaseUuid(base, name = "DB") {
  try {
    const response = await fetch(new URL(explorerPath, base));
    const listing = await response.json();
    const database = (listing.result ?? []).find((entry) => entry.name === name);
    return database?.uuid ?? null;
  } catch {
    return null;
  }
}

export async function runSql(base, databaseId, sql) {
  const response = await fetch(new URL(`${explorerPath}/${databaseId}/raw`, base), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  const payload = await response.json();
  const result = payload.result?.[0];
  if (!response.ok || !result?.success) {
    const detail = payload.errors?.map((error) => error.message).join("; ") || JSON.stringify(payload);
    throw new Error(detail);
  }
  return result.results;
}

export async function appliedMigrations(base, databaseId) {
  try {
    const rows = (await runSql(base, databaseId, "select name from d1_migrations")).rows ?? [];
    return rows.map((row) => row[0]);
  } catch {
    return [];
  }
}

/**
 * How far the running instance has drifted from drizzle/.
 * A null databaseId means the instance keeps no local D1 to compare against.
 */
export async function schemaDrift(base) {
  const files = await migrationFiles();
  const databaseId = await databaseUuid(base);
  if (databaseId === null) return { databaseId: null, applied: 0, pending: [] };
  const applied = await appliedMigrations(base, databaseId);
  const pending = pendingNames(files, applied);
  return { databaseId, applied: files.length - pending.length, pending };
}
