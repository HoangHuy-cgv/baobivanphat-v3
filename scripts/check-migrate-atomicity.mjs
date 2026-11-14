import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { applyMigration, databaseUuid, runSql } from "./control-v3/schema.mjs";

/**
 * Proves that scripts/db-migrate.mjs applies a table rebuild to a database that already holds rows,
 * and that the statement-at-a-time loop it replaced does not.
 *
 * Runs against its own throwaway instance and state dir; the dev database is never touched.
 */

const root = path.resolve(import.meta.dirname, "..");
const stateDir = ".cloudflare/state-migrate-check";
const devPort = 5173;
const file = "0031_drop_sales_order_vat_rate.sql";
const seedOrder = "so-check-1";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function freePort(from) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(freePort(from + 1)));
    server.listen(from, "127.0.0.1", () => {
      server.close(() => resolve(from));
    });
  });
}

async function waitForServer(baseUrl, child) {
  const deadline = Date.now() + 120000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`check server exited early with ${child.exitCode}`);
    try {
      await fetch(`${baseUrl}/api/access/me`);
      return;
    } catch {}
    if (Date.now() > deadline) throw new Error(`check server did not answer at ${baseUrl}`);
    await sleep(500);
  }
}

function migrate(baseUrl) {
  return spawnSync(process.execPath, [path.join(root, "scripts", "db-migrate.mjs")], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, DB_BASE_URL: baseUrl },
  });
}

const failures = [];
function expect(condition, message) {
  console.log(`  ${condition ? "pass" : "FAIL"}  ${message}`);
  if (!condition) failures.push(message);
}

async function count(base, databaseId, sql) {
  const result = await runSql(base, databaseId, sql);
  return result.rows?.[0]?.[0] ?? 0;
}

const statementsOf = async (name) =>
  (await readFile(path.join(root, "drizzle", name), "utf8"))
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);

let child;
let base = "";
try {
  const dir = path.resolve(root, stateDir);
  if (!dir.startsWith(root + path.sep)) throw new Error("refusing a state dir outside the repo");
  fs.rmSync(dir, { recursive: true, force: true });

  const port = await freePort(5186);
  if (port === devPort) throw new Error(`refusing dev port ${devPort}`);
  base = `http://localhost:${port}`;
  child = spawn("pnpm", ["exec", "vite", "--port", String(port), "--strictPort"], {
    cwd: root,
    stdio: ["ignore", "ignore", "inherit"],
    env: {
      ...process.env,
      CF_STATE_DIR: stateDir,
      DB_BASE_URL: base,
      E2E_BASE_URL: base,
      VERIFY_BASE_URL: base,
    },
  });
  console.log(`check-migrate-atomicity: server ${base} state ${stateDir}`);
  await waitForServer(base, child);

  const databaseId = await databaseUuid(base);
  if (!databaseId) throw new Error(`no local D1 database at ${base}`);

  const fresh = migrate(base);
  expect(fresh.status === 0, `a fresh database migrates (exit ${fresh.status})`);

  // Put the database back the way the dev one is: rows in the order tables, 0031 not yet applied.
  await runSql(base, databaseId, "alter table sales_order add column vat_rate integer default 8 not null");
  await runSql(base, databaseId, `delete from d1_migrations where name = '${file}'`);
  await runSql(
    base,
    databaseId,
    `insert into sales_order (id, code, customer_id, payment_mode, created_at, updated_at)
     values ('${seedOrder}', 'SO-CHECK-1', 'cus-check-1', 'prepaid', 1, 1)`,
  );
  await runSql(
    base,
    databaseId,
    `insert into sales_order_line (id, order_id, product_id, product_name, product_group, print_type, quantity, spec_json, created_at, updated_at)
     values ('sol-check-1', '${seedOrder}', 'prod-check-1', 'Túi kiểm tra', 'laminated_pouch', 'rotogravure', 1000, '{}', 1, 1)`,
  );
  await runSql(
    base,
    databaseId,
    `insert into sales_quantity_lock (id, line_id, quantity, actor_id, at)
     values ('sql-check-1', 'sol-check-1', 1000, 'emp-check-1', 1)`,
  );

  expect(
    (await count(base, databaseId, "select count(*) from sales_order")) === 1 &&
      (await count(base, databaseId, "select count(*) from sales_order_line")) === 1 &&
      (await count(base, databaseId, "select count(*) from sales_quantity_lock")) === 1,
    "fixture holds one order, one line and one quantity lock",
  );
  expect(
    (await count(base, databaseId, "select count(*) from pragma_foreign_key_check")) === 0,
    "fixture is referentially sound before the migration",
  );

  // The loop the runner used to run: one request per statement, so the file's pragma dies with its statement.
  let legacyError = "";
  for (const statement of await statementsOf(file)) {
    try {
      await runSql(base, databaseId, statement);
    } catch (error) {
      legacyError = error.message;
      break;
    }
  }
  expect(
    legacyError.includes("FOREIGN KEY constraint failed"),
    `the old statement-at-a-time loop fails on a populated database (${legacyError || "no error"})`,
  );
  expect(
    (await count(base, databaseId, "select count(*) from sqlite_schema where name = '__new_sales_order'")) === 1 &&
      (await count(base, databaseId, "select count(*) from pragma_table_info('sales_order') where name = 'vat_rate'")) === 1 &&
      (await count(base, databaseId, `select count(*) from d1_migrations where name = '${file}'`)) === 0,
    "the old loop leaves the table half rebuilt and the file unrecorded",
  );
  await runSql(base, databaseId, "drop table if exists __new_sales_order");

  // The shipped runner: same file, same database, one transaction.
  const applied = migrate(base);
  expect(
    applied.status === 0 && applied.stdout.includes(`applied ${file}`),
    `the runner applies ${file} to the populated database (exit ${applied.status})`,
  );
  expect(
    (await count(base, databaseId, "select count(*) from pragma_table_info('sales_order') where name = 'vat_rate'")) === 0,
    "sales_order no longer has vat_rate",
  );
  expect(
    (await count(base, databaseId, "select count(*) from sales_order")) === 1 &&
      (await count(base, databaseId, "select count(*) from sales_order_line")) === 1 &&
      (await count(base, databaseId, "select count(*) from sales_quantity_lock")) === 1,
    "the rebuild kept the order, its line and its quantity lock",
  );
  expect(
    (await count(
      base,
      databaseId,
      "select count(*) from sales_order_line l join sales_order o on o.id = l.order_id",
    )) === 1,
    "the line still points at its order",
  );
  expect(
    (await count(base, databaseId, "select count(*) from pragma_foreign_key_check")) === 0,
    "no row points at a missing parent after the migration",
  );
  expect(
    (await count(base, databaseId, `select count(*) from d1_migrations where name = '${file}'`)) === 1,
    "the file is recorded once, in the same transaction",
  );
  expect(
    (await count(
      base,
      databaseId,
      "select count(*) from sqlite_schema where type = 'index' and name in ('sales_order_code_unique', 'sales_order_customer_state', 'sales_order_quotation_unique')",
    )) === 3,
    "the rebuilt table kept its indexes",
  );

  // Discarding the deferred checks must not make a genuinely broken file commit.
  let orphanError = "";
  try {
    await applyMigration(base, databaseId, "check-orphan.sql", ["drop table sales_order"]);
  } catch (error) {
    orphanError = error.message;
  }
  expect(orphanError.includes("missing parent"), `a file that orphans rows is refused (${orphanError || "no error"})`);
  expect(
    (await count(base, databaseId, "select count(*) from sales_order")) === 1 &&
      (await count(base, databaseId, "select count(*) from d1_migrations where name = 'check-orphan.sql'")) === 0,
    "the refused file left the order table and the registry untouched",
  );
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error));
  console.error(`  FAIL  ${failures.at(-1)}`);
} finally {
  if (child && child.exitCode === null) {
    child.kill("SIGTERM");
    const deadline = Date.now() + 8000;
    while (child.exitCode === null && Date.now() < deadline) await sleep(250);
    if (child.exitCode === null) child.kill("SIGKILL");
  }
  fs.rmSync(path.resolve(root, stateDir), { recursive: true, force: true });
}

console.log(`check-migrate-atomicity: ${failures.length === 0 ? "pass" : `${failures.length} failed`}`);
process.exit(failures.length === 0 ? 0 : 1);
