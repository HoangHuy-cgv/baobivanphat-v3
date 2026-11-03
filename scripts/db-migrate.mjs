import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const base = process.env.DB_BASE_URL ?? "http://localhost:5173";
const explorer = new URL("/cdn-cgi/local/explorer/api/d1/database", base);
const migrationsDirectory = path.join(root, "drizzle");

async function raw(databaseId, sql) {
  const response = await fetch(new URL(`${explorer.pathname}/${databaseId}/raw`, base), {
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

let databaseId;
try {
  const listing = await (await fetch(explorer)).json();
  const database = (listing.result ?? []).find((entry) => entry.name === "DB");
  databaseId = database?.uuid;
} catch (error) {
  console.error(`db:migrate cannot reach ${base}: ${error.message}`);
  console.error("start the dev server first: pnpm dev");
  process.exit(1);
}
if (!databaseId) {
  console.error("db:migrate found no local database named DB; start pnpm dev and load the app once");
  process.exit(1);
}

await raw(
  databaseId,
  "create table if not exists d1_migrations (id integer primary key autoincrement, name text unique, applied_at timestamp default current_timestamp not null)",
);
const applied = new Set(
  ((await raw(databaseId, "select name from d1_migrations")).rows ?? []).map((row) => row[0]),
);

const files = (await readdir(migrationsDirectory))
  .filter((file) => file.endsWith(".sql"))
  .sort();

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
      await raw(databaseId, statement);
    } catch (error) {
      console.error(`db:migrate failed in ${file}: ${error.message}`);
      process.exit(1);
    }
  }
  await raw(databaseId, `insert into d1_migrations (name) values ('${file.replaceAll("'", "''")}')`);
  appliedCount += 1;
  console.log(`applied ${file} (${statements.length} statements)`);
}

console.log(`db:migrate on ${databaseId}: ${appliedCount} applied, ${files.length - appliedCount} already applied`);
