import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { hashPassword } from "better-auth/crypto";

import {
  codeReservations,
  mapEmployees,
  mapMaterials,
  mapPartners,
  mapPrintTools,
  mapProducts,
} from "./lib/import-master-map.mjs";
import {
  dumpDatabase,
  importStatements,
  pendingEmployees,
  remoteTarget,
  sqliteTarget,
  tableCounts,
  verifyCarried,
} from "./lib/import-target.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONVERTED_EXPORT =
  process.env.IMPORT_MASTER_SQL ??
  "C:/Workspace/repos/work/baobivanphat-v2/work/import-master.sql";
const V1_DUMP =
  process.env.IMPORT_V1_DUMP ??
  "C:/Workspace/repos/work/baobivanphat-v2/backups/baobivanphat-v1-2026-10-22.sql";
const BACKUP_DIR = process.env.IMPORT_BACKUP_DIR ?? "C:/Workspace/backups";
const TABLES = [
  "user",
  "account",
  "employee",
  "partner",
  "material",
  "product",
  "print_tool",
  "code_allocation",
  "import_marker",
];

const CONVERTED_SCHEMA = `
create table partners (id text, code text, full_name text, short_name text, is_customer integer, is_supplier integer, payment_mode text, payment_term text, phone text, address text, tax_code text, created_at text);
create table brands (id text, code text, customer_id text, full_name text, short_name text, created_at text);
create table materials (id text, code text, full_name text, short_name text, kind text, unit text, created_at text, updated_at text);
create table employees (id text, code text, full_name text, short_name text, email text, phone text, role text, station text, use_app integer, active integer, created_at text, updated_at text);
create table sequences (kind text, period text, next_no integer, unique(kind, period));
`;

function loadDotEnv() {
  const file = path.join(ROOT, ".import.env");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].trim();
  }
}

function parseArgs(argv) {
  const args = new Map();
  for (const entry of argv.slice(2)) {
    const [key, value = "true"] = entry.replace(/^--/, "").split("=");
    args.set(key, value);
  }
  return args;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function loadConvertedExport(tempDir) {
  const db = new DatabaseSync(path.join(tempDir, "converted.sqlite"));
  db.exec(CONVERTED_SCHEMA);
  db.exec(readFileSync(CONVERTED_EXPORT, "utf8"));
  return db;
}

function loadV1Dump(tempDir) {
  const db = new DatabaseSync(path.join(tempDir, "v1.sqlite"));
  db.exec("pragma foreign_keys=off");
  db.exec(readFileSync(V1_DUMP, "utf8"));
  return db;
}

function readSources(tempDir) {
  const converted = loadConvertedExport(tempDir);
  const v1 = loadV1Dump(tempDir);
  const appUse = new Map(
    v1.prepare("select code, use_app from employees").all().map((row) => [row.code, row.use_app]),
  );
  const sources = {
    partners: converted.prepare("select * from partners order by code").all(),
    materials: converted.prepare("select * from materials order by code").all(),
    employees: converted
      .prepare("select * from employees order by code")
      .all()
      .map((row) => ({ ...row, use_app: appUse.get(row.code) ?? row.use_app })),
    products: v1.prepare("select * from products order by code").all(),
    cylinders: v1.prepare("select * from cylinders order by code").all(),
  };
  converted.close();
  v1.close();
  return sources;
}

function planOf(sources) {
  const partners = mapPartners(sources.partners);
  const materials = mapMaterials(sources.materials);
  const employees = mapEmployees(sources.employees);
  const products = mapProducts(sources.products);
  const printTools = mapPrintTools(sources.cylinders);
  return {
    partners,
    materials,
    employees,
    products,
    printTools,
    reservations: codeReservations(sources),
    sourceCounts: {
      partners: sources.partners.length,
      materials: sources.materials.length,
      employees: sources.employees.length,
      products: sources.products.length,
      printTools: sources.cylinders.length,
    },
  };
}

function reportPlan(plan) {
  const lines = [];
  lines.push("== source rows");
  for (const [table, count] of Object.entries(plan.sourceCounts)) lines.push(`  ${table}  ${count}`);
  lines.push("\n== carried");
  for (const key of ["employees", "partners", "materials", "products", "printTools"]) {
    lines.push(`  ${key}  ${plan[key].carry.length} of ${plan.sourceCounts[key]}`);
  }
  const stopped = ["employees", "partners", "materials", "products", "printTools"].flatMap((key) =>
    plan[key].stop.map((row) => ({ table: key, ...row })),
  );
  lines.push(`\n== stopped rows ${stopped.length}`);
  for (const row of stopped) lines.push(`  ${row.table}  ${row.code}  ${row.reason}`);
  lines.push("\n== code series reserved to the highest export code");
  for (const reservation of plan.reservations) {
    const next = `${reservation.series}-${String(reservation.value + 1).padStart(5, "0")}`;
    lines.push(`  ${reservation.series}  reserved to ${reservation.value}  next create ${next}`);
  }
  lines.push("\n== carried code sample");
  for (const key of ["employees", "partners", "materials", "products", "printTools"]) {
    const sample = plan[key].carry[0];
    lines.push(
      `  ${key}  ${sample.code}  ${sample.name ?? sample.product}  ${sample.role ?? sample.productGroup ?? sample.location ?? ""}`,
    );
  }
  return lines.join("\n");
}

function targetOf(args) {
  const kind = args.get("target");
  if (kind === "remote") {
    const id = process.env.V3_D1_ID;
    if (!id) fail("--target=remote needs V3_D1_ID in .import.env");
    if (!process.env.CLOUDFLARE_API_TOKEN) {
      fail("--target=remote needs CLOUDFLARE_API_TOKEN in .import.env; it is empty today");
    }
    return remoteTarget(id);
  }
  if (kind === "sqlite") {
    const file = args.get("db");
    if (!file) fail("--target=sqlite needs --db=<file>");
    const resolved = path.resolve(file);
    if (resolved.includes(".cloudflare")) {
      fail("the browser suite database under .cloudflare is never an import target");
    }
    if (!existsSync(resolved)) fail(`no database at ${resolved}; apply the migrations first`);
    return sqliteTarget(resolved);
  }
  fail("pass --target=sqlite --db=<file> or --target=remote");
}

function reportCounts(before, after) {
  const lines = ["\n== rows per table  before  after  inserted"];
  for (const table of TABLES) {
    const delta = (after[table] ?? 0) - (before[table] ?? 0);
    lines.push(`  ${table.padEnd(16)} ${String(before[table] ?? 0).padStart(6)} ${String(after[table] ?? 0).padStart(6)} ${String(delta).padStart(8)}`);
  }
  return lines.join("\n");
}

async function main() {
  loadDotEnv();
  const args = parseArgs(process.argv);
  const apply = args.get("apply") === "true";
  if (!existsSync(CONVERTED_EXPORT)) fail(`no converted export at ${CONVERTED_EXPORT}`);
  if (!existsSync(V1_DUMP)) fail(`no v1 dump at ${V1_DUMP}`);

  const tempDir = mkdtempSync(path.join(os.tmpdir(), "v3-import-"));
  const sources = readSources(tempDir);
  const plan = planOf(sources);
  console.log(reportPlan(plan));

  if (!apply) {
    console.log("\ndry run; pass --apply to write");
    rmSync(tempDir, { recursive: true, force: true });
    return;
  }

  const target = targetOf(args);
  const before = tableCounts(target, TABLES);
  const stamp = new Date().toISOString().replaceAll(":", "-").slice(0, 19);
  const backup = path.join(BACKUP_DIR, `baobivanphat-v3-${stamp}-pre-import.sql`);
  const dump = dumpDatabase(target, backup, stamp);
  console.log(`\n== backup ${dump.file}  tables ${dump.tables}`);

  const passwordHash = await hashPassword(process.env.IMPORT_TEMP_PASSWORD ?? "VanPhat!2026");
  const employees = pendingEmployees(target, plan.employees);
  if (employees.present > 0) {
    console.log(`\n== employees already present, left untouched: ${employees.present}`);
  }
  const statements = importStatements({ ...plan, employees }, passwordHash);
  target.exec(statements);
  const after = tableCounts(target, TABLES);
  console.log(reportCounts(before, after));

  const verified = verifyCarried(target, plan);
  console.log("\n== carried codes present");
  for (const entry of verified) {
    console.log(`  ${entry.table.padEnd(12)} ${entry.present} of ${entry.carried}`);
  }
  const missing = verified.filter((entry) => entry.present !== entry.carried);
  if (missing.length > 0) {
    target.close();
    rmSync(tempDir, { recursive: true, force: true });
    fail(`the target is short of carried codes: ${missing.map((entry) => entry.table).join(", ")}`);
  }

  const next = target.all(
    "select series, coalesce(max(value), 0) + 1 as value from code_allocation group by series order by series",
  );
  console.log("\n== next allocated code per series");
  for (const row of next) {
    console.log(`  ${row.series}  ${row.series}-${String(row.value).padStart(5, "0")}`);
  }
  target.close();
  rmSync(tempDir, { recursive: true, force: true });
}

await main();
