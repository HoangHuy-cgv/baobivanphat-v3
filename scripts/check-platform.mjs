import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const root = path.resolve(import.meta.dirname, "..");
const mode = process.argv[2];
const modes = new Set(["codes", "change-log"]);

if (!modes.has(mode)) {
  console.error(`check-platform: expected one of ${[...modes].join(", ")}, got "${mode ?? ""}"`);
  process.exit(1);
}

const failures = [];
function check(ok, message) {
  if (ok) {
    console.log(`  ok    ${message}`);
  } else {
    failures.push(message);
    console.log(`  FAIL  ${message}`);
  }
}

function read(relativePath) {
  return readFileSync(path.join(root, relativePath), "utf8");
}

function sourceFiles(directory) {
  const full = path.join(root, directory);
  const files = [];
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    const child = path.join(full, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      files.push(...sourceFiles(path.join(directory, entry.name)));
    } else if ([".ts", ".tsx"].includes(path.extname(entry.name))) {
      files.push(child);
    }
  }
  return files;
}

function relative(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function buildDatabase() {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-platform-"));
  const db = new DatabaseSync(path.join(directory, `${mode}.sqlite`));
  const migrations = readdirSync(path.join(root, "drizzle"))
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const name of migrations) {
    const sql = read(`drizzle/${name}`);
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
  return db;
}

// The gate cannot start cf dev, so it runs the real migrations and the real service
// against SQLite, the engine D1 runs. The D1 proof is scripts/verify-platform.mjs.
function envFor(db) {
  return {
    DB: {
      prepare(sql) {
        return {
          bind(...params) {
            return {
              async first() {
                return db.prepare(sql).get(...params) ?? null;
              },
              async run() {
                const info = db.prepare(sql).run(...params);
                return {
                  success: true,
                  meta: {
                    last_row_id: Number(info.lastInsertRowid),
                    changes: Number(info.changes),
                  },
                };
              },
              async all() {
                return { results: db.prepare(sql).all(...params) };
              },
            };
          },
        };
      },
    },
  };
}

function countRows(db, table) {
  return Number(db.prepare(`select count(*) as total from ${table}`).get().total);
}

function refuses(db, sql) {
  try {
    db.exec(sql);
    return false;
  } catch {
    return true;
  }
}

function manifest() {
  return read("src/modules/platform/manifest.ts");
}

function assertSurface(table, writer) {
  const surface = read("src/modules/platform/public.ts");
  check(new RegExp(`export \\{ ${writer} \\}`).test(surface), `public.ts exports ${writer}`);
  check(manifest().includes(`"${table}"`), `manifest.ownedTables names ${table}`);
  const outsiders = sourceFiles("src")
    .concat(sourceFiles("api"))
    .filter((file) => !relative(file).startsWith("src/modules/platform/"))
    .filter((file) => new RegExp(`${table}|${writer}`).test(readFileSync(file, "utf8")));
  check(outsiders.length === 0, `${table} is reached only through the platform module (${outsiders.map(relative).join(", ") || "no other file"})`);
}

async function checkCodes() {
  const { allocateCode } = await import("../src/modules/platform/service/code.ts");
  const db = buildDatabase();
  const env = envFor(db);
  const document = { kind: "document", prefix: "DH" };
  const at = new Date("2026-11-15T03:00:00Z");

  const issued = [];
  for (let index = 0; index < 25; index += 1) {
    issued.push(await allocateCode(env, { request: document, requestId: `action-${index}`, at }));
  }
  check(new Set(issued.map((code) => code.code)).size === 25, "25 calls issue 25 distinct codes");
  check(issued.every((code, index) => code.value === index + 1), "the values run 1 to 25 with no hole");
  check(issued[0].code === "DH-2611-001" && issued[24].code === "DH-2611-025", "a document code is prefix, month, and three digits");

  const rowsBeforeRetry = countRows(db, "code_allocation");
  const repeated = await allocateCode(env, { request: document, requestId: "action-7", at });
  check(repeated.value === 8 && repeated.code === issued[7].code, "a repeated request returns the stored code");
  check(countRows(db, "code_allocation") === rowsBeforeRetry, "a repeated request spends no number");

  const parallel = await Promise.all(
    [0, 1, 2].map(() => allocateCode(env, { request: document, requestId: "action-parallel", at })),
  );
  check(new Set(parallel.map((code) => code.code)).size === 1, "three concurrent retries of one action issue one code");
  check(parallel[0].value === 26, "the concurrent retries spend one number, the 26th");
  check(countRows(db, "code_allocation") === rowsBeforeRetry + 1, "one row for one action");

  const rowsBeforeRefusal = countRows(db, "code_allocation");
  let refusal = null;
  try {
    await allocateCode(env, { request: { kind: "document", prefix: "ZZ" }, requestId: "bad", at });
  } catch (error) {
    refusal = error;
  }
  check(refusal?.code === "unknown_prefix", "an unknown prefix is refused");
  check(countRows(db, "code_allocation") === rowsBeforeRefusal, "a refused call stores no row, so it leaves no hole");

  check(
    refuses(db, "insert into code_allocation (series, request_id, value, allocated_at) values ('DH-2611', 'stale-writer', 1, 0)"),
    "a second row with a number already issued is refused",
  );
  check(refuses(db, "update code_allocation set value = 99 where series = 'DH-2611'"), "code_allocation refuses an update");
  check(refuses(db, "delete from code_allocation"), "code_allocation refuses a delete");

  const beforeMonthEnd = new Date("2026-11-30T16:59:59.999Z");
  const afterMonthStart = new Date("2026-11-30T17:00:00.000Z");
  const november = await allocateCode(env, { request: document, requestId: "boundary-nov", at: beforeMonthEnd });
  const december = await allocateCode(env, { request: document, requestId: "boundary-dec", at: afterMonthStart });
  check(november.value === 27 && november.code === "DH-2611-027", "23:59:59 in Vietnam still issues in 2611");
  check(december.value === 1 && december.code === "DH-2612-001", "00:00:00 in Vietnam starts 2612 at 001");
  check(december.code !== november.code, "the new month reissues no code");

  const master = { kind: "master", prefix: "SP" };
  const productOne = await allocateCode(env, { request: master, requestId: "product-1", at: beforeMonthEnd });
  const productTwo = await allocateCode(env, { request: master, requestId: "product-2", at: afterMonthStart });
  check(productOne.value === 1 && productTwo.value === 2, "a master series never resets across a month");
  check(productTwo.code === "SP-00002", "a master code is a prefix and five digits");

  const full = { kind: "document", prefix: "PO" };
  for (let index = 0; index < 999; index += 1) {
    await allocateCode(env, { request: full, requestId: `fill-${index}`, at });
  }
  const rowsBeforeFull = countRows(db, "code_allocation");
  let exhausted = null;
  try {
    await allocateCode(env, { request: full, requestId: "overflow", at });
  } catch (error) {
    exhausted = error;
  }
  check(exhausted?.code === "series_exhausted", "a full document series refuses the thousandth code");
  check(countRows(db, "code_allocation") === rowsBeforeFull, "the refusal on a full series stores nothing");

  const counters = db
    .prepare(
      "select name from sqlite_master where type = 'table' and name not like 'sqlite_%' and (name like '%sequence%' or name like '%counter%')",
    )
    .all();
  check(counters.length === 0, "the schema holds no second counter table");

  const source = read("src/modules/platform/service/code.ts");
  check(source.includes("insert into code_allocation"), "the service writes the allocation table");
  check(!/update\s+code_allocation/i.test(source), "the service never updates an allocation");
  check(!/delete\s+from\s+code_allocation/i.test(source), "the service never deletes an allocation");
  check(
    source.includes("coalesce(max(value), 0) + 1"),
    "the database picks the next number inside the insert",
  );

  assertSurface("code_allocation", "allocateCode");
  return `${countRows(db, "code_allocation")} allocations, ${new Set(issued.map((code) => code.code)).size} distinct in the first burst`;
}

async function checkChangeLog() {
  const { recordChange } = await import("../src/modules/platform/service/change-log.ts");
  const db = buildDatabase();
  const env = envFor(db);
  const actor = { userId: "user-1", phone: null, name: "Test Person" };
  const at = new Date("2026-11-15T03:00:00Z");

  const stored = await recordChange(
    env,
    actor,
    {
      entity: "sales_order",
      entityId: "so-1",
      field: "unit_price_vnd",
      before: "1000",
      after: "1200",
    },
    at,
  );
  check(stored !== null && stored.id > 0, "a human edit stores one row");
  check(countRows(db, "change_log") === 1, "one edit writes exactly one row");

  const row = db.prepare("select * from change_log where id = ?").get(stored.id);
  check(
    row.entity === "sales_order" && row.entity_id === "so-1" && row.field === "unit_price_vnd",
    "the row names the entity, the entity id, and the field",
  );
  check(row.before === "1000" && row.after === "1200", "the row keeps the value before and after");
  check(row.actor_id === "user-1", "the row names the actor");
  check(Number(row.at) === Math.floor(at.getTime() / 1000), "the row carries the time");

  const withoutActor = await recordChange(
    env,
    null,
    { entity: "sales_order", entityId: "so-1", field: "unit_price_vnd", before: "1200", after: "1300" },
    at,
  );
  check(withoutActor === null, "a write with no actor returns nothing");
  check(countRows(db, "change_log") === 1, "a write no human performed stores no row");

  const reasoned = await recordChange(
    env,
    actor,
    {
      entity: "sales_order_line",
      entityId: "line-1",
      field: "quantity",
      before: "100",
      after: "120",
      reason: "customer added 20",
    },
    at,
  );
  const reasonRow = db.prepare("select * from change_log where id = ?").get(reasoned.id);
  check(reasonRow.reason === "customer added 20", "the row carries a reason when the rule asks for one");

  const unchanged = await recordChange(
    env,
    actor,
    { entity: "sales_order_line", entityId: "line-1", field: "quantity", before: "120", after: "120" },
    at,
  );
  check(unchanged === null, "a save that changes nothing returns nothing");
  check(countRows(db, "change_log") === 2, "a save that changes nothing stores no row");

  let invalid = null;
  try {
    await recordChange(
      env,
      actor,
      { entity: " ", entityId: "so-1", field: "state", before: null, after: "sale" },
      at,
    );
  } catch (error) {
    invalid = error;
  }
  check(invalid !== null, "a row with no entity is refused");
  check(countRows(db, "change_log") === 2, "a refused row stores nothing");

  check(refuses(db, "update change_log set after = 'x' where id = 1"), "change_log refuses an update");
  check(refuses(db, "delete from change_log where id = 1"), "change_log refuses a delete");

  const source = read("src/modules/platform/service/change-log.ts");
  check(!/update\s+change_log/i.test(source), "the service never updates a log row");
  check(!/delete\s+from\s+change_log/i.test(source), "the service never deletes a log row");

  assertSurface("change_log", "recordChange");
  return `${countRows(db, "change_log")} rows from two human edits, one refusal, and one no-op`;
}

const summary = mode === "codes" ? await checkCodes() : await checkChangeLog();

if (failures.length > 0) {
  console.error(`${mode}: ${failures.length} failure(s)`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`${mode} ok: ${summary}`);
