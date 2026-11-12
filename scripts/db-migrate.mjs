import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  appliedMigrations,
  databaseUuid,
  migrationFiles,
  runSql,
} from "./control-v3/schema.mjs";
import { resolveDatabaseName } from "./control-v3/worktree.mjs";

const root = path.resolve(import.meta.dirname, "..");
const base = process.env.DB_BASE_URL ?? "http://localhost:5173";
const databaseName = resolveDatabaseName();
const migrationsDirectory = path.join(root, "drizzle");

console.log(`db:migrate target ${base} database ${databaseName}`);

const databaseId = await databaseUuid(base, databaseName);
if (!databaseId) {
  console.error(`db:migrate found no local database named ${databaseName} at ${base}`);
  console.error("start the dev server first: pnpm dev");
  process.exit(1);
}

await runSql(
  base,
  databaseId,
  "create table if not exists d1_migrations (id integer primary key autoincrement, name text unique, applied_at timestamp default current_timestamp not null)",
);
const applied = new Set(await appliedMigrations(base, databaseId));

const files = await migrationFiles();

let appliedCount = 0;
for (const file of files) {
  if (applied.has(file)) continue;
  const content = await readFile(path.join(migrationsDirectory, file), "utf8");
  const statements = content
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  for (const statement of statements) {
    try {
      await runSql(base, databaseId, statement);
    } catch (error) {
      console.error(`db:migrate failed in ${file}: ${error.message}`);
      process.exit(1);
    }
  }
  await runSql(base, databaseId, `insert into d1_migrations (name) values ('${file.replaceAll("'", "''")}')`);
  appliedCount += 1;
  console.log(`applied ${file} (${statements.length} statements)`);
}

console.log(`db:migrate on ${databaseId}: ${appliedCount} applied, ${files.length - appliedCount} already applied`);
