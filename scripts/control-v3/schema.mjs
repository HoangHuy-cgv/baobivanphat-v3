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

/**
 * Aborts the transaction that applied a file when rows are left pointing at a parent that is gone.
 * SQLite has no conditional error, so an integer overflow is the one statement that always fails.
 */
const foreignKeyGate =
  "select case when (select count(*) from pragma_foreign_key_check) = 0 then 1 else abs(-9223372036854775808) end as fk_gate";
const gateFailure = "integer overflow";

/**
 * Names of tables whose rows point at a parent that does not exist. Empty on a sound database.
 * `PRAGMA defer_foreign_keys` only postpones the check, so this is what decides whether a file may commit.
 */
export async function foreignKeyViolations(base, databaseId) {
  const result = await runSql(base, databaseId, "select count(*) from pragma_foreign_key_check");
  return result.rows?.[0]?.[0] ?? 0;
}

/**
 * Apply one migration file, and record it in `d1_migrations`, in a single transaction.
 *
 * D1 runs every request inside one implicit transaction, so a file sent as one request either lands
 * whole or not at all. That is also the only place a `PRAGMA defer_foreign_keys` the file relies on
 * can hold: sent one statement at a time, each statement gets its own transaction and the pragma dies
 * with it. Deferring is not the same as disabling, though: a table rebuild that drops a parent still
 * leaves checks outstanding that a later rename does not clear, and the commit refuses. So the file is
 * closed with `PRAGMA foreign_key_check` as a gate and, only when that gate passes, `PRAGMA
 * defer_foreign_keys=OFF`, which is what discards those stale checks. A file that really leaves
 * orphans trips the gate and the whole transaction rolls back.
 */
export async function applyMigration(base, databaseId, file, statements) {
  const batch = [
    "PRAGMA defer_foreign_keys=TRUE",
    ...statements,
    `insert into d1_migrations (name) values ('${file.replaceAll("'", "''")}')`,
    foreignKeyGate,
    "PRAGMA defer_foreign_keys=OFF",
  ];
  try {
    await runSqlBatch(base, databaseId, batch);
  } catch (error) {
    if (error.message.includes(gateFailure)) {
      throw new Error("rows would be left pointing at a missing parent, so nothing was applied");
    }
    throw error;
  }
}

async function runSqlBatch(base, databaseId, statements) {
  const response = await fetch(new URL(`${explorerPath}/${databaseId}/raw`, base), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ batch: statements.map((sql) => ({ sql })) }),
  });
  const payload = await response.json();
  if (!response.ok || !payload.success) {
    const detail = payload.errors?.map((error) => error.message).join("; ") || JSON.stringify(payload);
    throw new Error(detail);
  }
  return payload.result ?? [];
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
