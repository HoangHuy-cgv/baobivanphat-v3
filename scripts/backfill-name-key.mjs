import { nameKey } from "../src/modules/catalog/model/name.ts";
import { quote, remoteTarget, sqliteTarget } from "./lib/import-target.mjs";

const args = new Map(
  process.argv.slice(2).map((entry) => {
    const [key, value = "true"] = entry.replace(/^--/, "").split("=");
    return [key, value];
  }),
);

function targetFromArgs() {
  const kind = args.get("target");
  if (kind === "remote") {
    if (!process.env.V3_D1_ID) throw new Error("--target=remote needs V3_D1_ID");
    if (!process.env.CLOUDFLARE_API_TOKEN) throw new Error("--target=remote needs CLOUDFLARE_API_TOKEN");
    return remoteTarget(process.env.V3_D1_ID);
  }
  if (kind === "sqlite") {
    const file = args.get("db");
    if (!file) throw new Error("--target=sqlite needs --db=<file>");
    return sqliteTarget(file);
  }
  throw new Error("pass --target=sqlite --db=<file> or --target=remote");
}

const target = targetFromArgs();
const tables = ["partner", "material", "product"];
for (const table of tables) {
  const rows = target.all(`select id, name from ${table}`);
  const groups = new Map();
  for (const row of rows) {
    const key = nameKey(row.name);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const duplicates = [...groups.entries()].filter(([, list]) => list.length > 1);
  const statements = [];
  for (const [key, list] of groups) {
    if (list.length > 1) {
      console.log(`${table}: ${list.length} rows share "${key}" and keep no key: ${list.map((row) => row.id).join(", ")}`);
      continue;
    }
    statements.push(`update ${table} set name_key = ${quote(key)} where id = ${quote(list[0].id)}`);
  }
  target.exec(statements);
  const filled = target.all(`select count(*) as n from ${table} where name_key is not null`)[0].n;
  console.log(`${table}: ${statements.length} keys written, ${duplicates.length} duplicate groups skipped, ${filled} keys present`);
}
target.close();
