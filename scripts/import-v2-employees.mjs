import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { hashPassword } from "better-auth/crypto";

const ROOT = path.resolve(import.meta.dirname, "..");
const V2_DATABASE = process.env.V2_D1_ID;
const V3_DATABASE = process.env.V3_D1_ID;
const TEMP_PASSWORD = process.env.IMPORT_TEMP_PASSWORD ?? "VanPhat!2026";
const APPLY = process.argv.includes("--apply");

// decisions.tsv: v3-employee-exclusions-2026-11-03
const EXCLUDED_CODES = new Set([
  "NV-00012",
  "NV-00031",
  "NV-00028",
  "NV-00029",
  "NV-00030",
  "NV-00032",
  "NV-00033",
  "NV-00034",
]);

const ROLE_MAP = {
  worker: "technician",
  Admin: "director",
  technician: "technician",
  sales: "sales",
  accountant: "accountant",
  workshop_manager: "workshop_manager",
  director: "director",
};

if (!V2_DATABASE || !V3_DATABASE) {
  console.error("set V2_D1_ID and V3_D1_ID");
  process.exit(1);
}

function query(database, sql) {
  const command = `pnpm exec cf d1 query ${database} --sql "${sql}"`;
  const result = spawnSync(command, { cwd: ROOT, encoding: "utf8", shell: true });
  if (result.status !== 0) {
    process.stderr.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    process.exit(result.status ?? 1);
  }
  const start = result.stdout.indexOf("[");
  return JSON.parse(result.stdout.slice(start))[0].results;
}

function quote(value) {
  return value === null || value === undefined
    ? "NULL"
    : `'${String(value).replaceAll("'", "''")}'`;
}

function deriveShortName(row) {
  return row.short_name?.trim() || row.full_name.trim().split(/\s+/).at(-1) || row.code;
}

const v2Rows = query(
  V2_DATABASE,
  "select id, code, full_name, short_name, email, phone, role, station, use_app, active from employees order by code",
);
const existingCodes = new Set(
  query(V3_DATABASE, "select code from employee").map((row) => row.code),
);
const excluded = v2Rows.filter((row) => EXCLUDED_CODES.has(row.code));
const missing = v2Rows.filter(
  (row) => !EXCLUDED_CODES.has(row.code) && !existingCodes.has(row.code),
);

console.log(
  JSON.stringify(
    {
      v2Rows: v2Rows.length,
      excluded: excluded.map((row) => row.code),
      alreadyPresent: v2Rows.length - excluded.length - missing.length,
      toInsert: missing.length,
    },
    null,
    2,
  ),
);

if (missing.length === 0) {
  console.log("nothing to insert");
  process.exit(0);
}
if (!APPLY) {
  console.log("dry run; pass --apply to insert");
  process.exit(0);
}

const now = Math.floor(Date.now() / 1000);
const statements = [];
for (const row of missing) {
  const role = ROLE_MAP[row.role];
  if (!role) throw new Error(`no mapping for ${row.code} role ${row.role}`);
  const phone = row.phone?.trim() || row.code;
  const email =
    row.email?.trim() ||
    `${phone.replace(/[^A-Za-z0-9]/g, "").toLowerCase()}@import.baobivanphat.invalid`;
  const shortName = deriveShortName(row);
  const employeeEmail = row.email?.trim() || null;
  const userId = randomUUID();
  const employeeId = randomUUID();
  const accountId = randomUUID();
  const passwordHash = await hashPassword(TEMP_PASSWORD);

  statements.push({
    sql: `insert into user (id, name, email, email_verified, image, phone_number, phone_number_verified, created_at, updated_at) values (${quote(userId)}, ${quote(row.full_name)}, ${quote(email)}, 0, NULL, ${quote(phone)}, NULL, ${now}, ${now})`,
    params: [],
  });
  statements.push({
    sql: `insert into account (id, account_id, provider_id, user_id, password, created_at, updated_at) values (${quote(accountId)}, ${quote(userId)}, 'credential', ${quote(userId)}, ${quote(passwordHash)}, ${now}, ${now})`,
    params: [],
  });
  statements.push({
    sql: `insert into employee (id, code, name, short_name, email, phone, role, station, use_app, must_change_password, user_id, status, created_at) values (${quote(employeeId)}, ${quote(row.code)}, ${quote(row.full_name)}, ${quote(shortName)}, ${quote(employeeEmail)}, ${quote(phone)}, ${quote(role)}, ${quote(row.station)}, ${row.use_app ? 1 : 0}, 1, ${quote(userId)}, ${quote(row.active ? "active" : "inactive")}, ${now})`,
    params: [],
  });
}

const directory = mkdtempSync(path.join(os.tmpdir(), "v3-import-"));
const batchFile = path.join(directory, "batch.json");
writeFileSync(batchFile, `${JSON.stringify(statements, null, 2)}\n`, "utf8");
const command = `pnpm exec cf d1 query ${V3_DATABASE} --batch @${batchFile.replaceAll("\\", "/")}`;
const applied = spawnSync(command, { cwd: ROOT, encoding: "utf8", shell: true });
process.stdout.write(applied.stdout ?? "");
process.stderr.write(applied.stderr ?? "");
process.exit(applied.status ?? 1);
