import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "..");
const migrationsDirectory = path.join(root, "drizzle");
const drizzleConfig = path.join(root, "drizzle.config.ts");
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

/** The schema files `drizzle.config.ts` lists, in its order. That list is the contract. */
export async function schemaFiles() {
  const config = await readFile(drizzleConfig, "utf8");
  const listed = [...config.matchAll(/["']([^"']+schema\.ts)["']/g)].map((match) => match[1]);
  return listed.map((file) => path.resolve(root, file));
}

/** Source tokens with strings, identifiers and punctuation, comments and layout dropped. */
function tokens(source) {
  const list = [];
  let index = 0;
  while (index < source.length) {
    const character = source[index];
    const next = source[index + 1];
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (character === "/" && next === "/") {
      const end = source.indexOf("\n", index);
      index = end === -1 ? source.length : end;
      continue;
    }
    if (character === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      index = end === -1 ? source.length : end + 2;
      continue;
    }
    if (character === '"' || character === "'") {
      let end = index + 1;
      let value = "";
      while (end < source.length && source[end] !== character) {
        if (source[end] === "\\") end += 1;
        value += source[end];
        end += 1;
      }
      list.push({ kind: "string", value });
      index = end + 1;
      continue;
    }
    if (character === "`") {
      let end = index + 1;
      let depth = 0;
      while (end < source.length) {
        if (source[end] === "\\") {
          end += 2;
          continue;
        }
        if (depth === 0 && source[end] === "`") break;
        if (source[end] === "$" && source[end + 1] === "{") depth += 1;
        if (depth > 0 && source[end] === "}") depth -= 1;
        end += 1;
      }
      list.push({ kind: "template" });
      index = end + 1;
      continue;
    }
    if (/[A-Za-z_$]/.test(character)) {
      let end = index;
      while (end < source.length && /[A-Za-z0-9_$]/.test(source[end])) end += 1;
      list.push({ kind: "word", value: source.slice(index, end) });
      index = end;
      continue;
    }
    list.push({ kind: "punct", value: character });
    index += 1;
  }
  return list;
}

/**
 * Table to column names one schema source declares, read statically so a `.tsx` import it
 * re-exports cannot fail the parse the way a runtime import would.
 */
export function declaredTables(source) {
  const list = tokens(source);
  const tables = [];
  for (let index = 0; index < list.length; index += 1) {
    if (list[index].kind !== "word" || list[index].value !== "sqliteTable") continue;
    if (list[index + 1]?.value !== "(") continue;
    const named = list[index + 2];
    if (named?.kind !== "string") throw new Error("a sqliteTable call has no literal table name");
    let cursor = index + 3;
    while (cursor < list.length && list[cursor].value !== "{") cursor += 1;
    if (cursor === list.length) throw new Error(`cannot read the columns of table "${named.value}"`);
    const columns = [];
    let depth = 0;
    for (; cursor < list.length; cursor += 1) {
      const token = list[cursor];
      if (token.value === "{") {
        depth += 1;
        continue;
      }
      if (token.value === "}") {
        depth -= 1;
        if (depth === 0) break;
        continue;
      }
      if (depth !== 1 || token.kind !== "word" || list[cursor + 1]?.value !== ":") continue;
      const column = list[cursor + 4];
      if (list[cursor + 2]?.kind !== "word" || list[cursor + 3]?.value !== "(" || column?.kind !== "string") {
        throw new Error(`cannot read column "${token.value}" of table "${named.value}"`);
      }
      columns.push(column.value);
    }
    tables.push({ table: named.value, columns });
  }
  return tables;
}

/** Table to column names every schema file `drizzle.config.ts` lists declares. */
export async function expectedColumns() {
  const declared = [];
  for (const file of await schemaFiles()) {
    declared.push(...declaredTables(await readFile(file, "utf8")));
  }
  return declared;
}

const quote = (value) => value.replaceAll("'", "''");

/**
 * `{ table, column }` rows the running database actually has, for the tables asked about.
 * One query per table, because D1 refuses a compound SELECT over more than a few terms.
 */
export async function liveColumns(base, databaseId, tables) {
  const answered = await Promise.all(
    tables.map(async (table) => {
      const rows = (await runSql(base, databaseId, `select name from pragma_table_info('${quote(table)}')`)).rows ?? [];
      return rows.map((row) => ({ table, column: row[0] }));
    }),
  );
  return answered.flat();
}

/** `table.column` for every column the code declares and the database lacks, sorted. */
export function missingColumns(expected, actual) {
  const present = new Map();
  for (const { table, column } of actual) {
    if (!present.has(table)) present.set(table, new Set());
    present.get(table).add(column);
  }
  const missing = [];
  for (const { table, columns } of expected) {
    for (const column of columns) {
      if (!present.get(table)?.has(column)) missing.push(`${table}.${column}`);
    }
  }
  return missing.sort();
}

/**
 * How far the running instance has drifted from drizzle/ and from the columns the code reads.
 * A null databaseId means the instance keeps no local D1 to compare against.
 */
export async function schemaDrift(base) {
  const files = await migrationFiles();
  const databaseId = await databaseUuid(base);
  if (databaseId === null) return { databaseId: null, applied: 0, pending: [], missing: [] };
  const applied = await appliedMigrations(base, databaseId);
  const pending = pendingNames(files, applied);
  const expected = await expectedColumns();
  const actual = await liveColumns(base, databaseId, expected.map((entry) => entry.table));
  return { databaseId, applied: files.length - pending.length, pending, missing: missingColumns(expected, actual) };
}
