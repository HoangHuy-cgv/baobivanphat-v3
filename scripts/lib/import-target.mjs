import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { IMPORT_MARKER_SOURCE } from "./import-master-map.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const BATCH_SIZE = 100;

export function quote(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}

export function sqliteTarget(file) {
  const db = new DatabaseSync(file);
  return {
    name: file,
    all(sql) {
      return db.prepare(sql).all();
    },
    exec(statements) {
      db.exec("begin");
      try {
        for (const statement of statements) db.exec(statement);
        db.exec("commit");
      } catch (error) {
        db.exec("rollback");
        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}

function parseRows(stdout) {
  const text = stdout.replace(/\u001b\[[0-9;]*m/g, "");
  const start = text.search(/\[\s*\{/);
  const end = text.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error(`no rows in cf output:\n${stdout}`);
  return JSON.parse(text.slice(start, end + 1))[0].results;
}

function runCf(args, description) {
  const command = `pnpm exec cf ${args.join(" ")}`;
  const result = spawnSync(command, {
    cwd: ROOT,
    encoding: "utf8",
    shell: true,
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  });
  if (result.status !== 0) {
    process.stderr.write(result.stdout ?? "");
    process.stderr.write(result.stderr ?? "");
    throw new Error(`${description} failed with exit ${result.status}`);
  }
  return result.stdout ?? "";
}

export function remoteTarget(databaseId) {
  return {
    name: databaseId,
    all(sql) {
      return parseRows(runCf(["d1", "query", databaseId, "--sql", `"${sql.replaceAll('"', '\\"')}"`], "cf d1 query"));
    },
    exec(statements) {
      for (let index = 0; index < statements.length; index += BATCH_SIZE) {
        const chunk = statements.slice(index, index + BATCH_SIZE);
        const batchFile = path.join(process.env.TEMP ?? "/tmp", `v3-import-batch-${index}.json`);
        writeFileSync(
          batchFile,
          `${JSON.stringify(chunk.map((sql) => ({ sql, params: [] })))}\n`,
          "utf8",
        );
        runCf(
          ["d1", "query", databaseId, "--batch", `@${batchFile.replaceAll("\\", "/")}`],
          `cf d1 query batch at ${index}`,
        );
      }
    },
    close() {},
  };
}

export function tableCounts(target, tables) {
  const counts = {};
  for (const table of tables) {
    const rows = target.all(`select count(*) as n from ${table}`);
    counts[table] = Number(rows[0].n);
  }
  return counts;
}

export function dumpDatabase(target, file, stamp) {
  const objects = target
    .all(
      "select type, name, sql from sqlite_master where sql is not null and name not like 'sqlite_%' order by type = 'table' desc, type, name",
    )
    .filter((row) => row.sql !== null && !row.name.startsWith("_cf_"));
  const tables = objects.filter((object) => object.type === "table");
  const parts = [
    `-- baobivanphat-v3 backup taken ${stamp}\n`,
    "PRAGMA foreign_keys=OFF;\n",
    ...objects.map((object) => `${object.sql};\n`),
  ];
  for (const table of tables) {
    for (const row of target.all(`select * from \`${table.name}\``)) {
      const columns = Object.keys(row);
      const values = columns.map((column) => quote(row[column]));
      parts.push(
        `INSERT INTO \`${table.name}\` (${columns.map((column) => `\`${column}\``).join(", ")}) VALUES (${values.join(", ")});\n`,
      );
    }
  }
  writeFileSync(file, parts.join(""), "utf8");
  return { file, tables: tables.length };
}

export function pendingEmployees(target, employees) {
  const codes = new Set(target.all("select code from employee").map((row) => row.code));
  const phones = new Set([
    ...target.all("select phone from employee").map((row) => row.phone),
    ...target
      .all("select phone_number from user where phone_number is not null")
      .map((row) => row.phone_number),
  ]);
  const carry = employees.carry.filter((row) => !codes.has(row.code) && !phones.has(row.phone));
  return { carry, stop: employees.stop, present: employees.carry.length - carry.length };
}

export function verifyCarried(target, plan) {
  const tables = [
    ["partner", plan.partners.carry],
    ["material", plan.materials.carry],
    ["employee", plan.employees.carry],
    ["product", plan.products.carry],
    ["print_tool", plan.printTools.carry],
  ];
  const report = [];
  for (const [table, rows] of tables) {
    if (rows.length === 0) continue;
    const codes = rows.map((row) => quote(row.code)).join(", ");
    const present = Number(target.all(`select count(*) as n from ${table} where code in (${codes})`)[0].n);
    report.push({ table, carried: rows.length, present });
  }
  return report;
}

function partnerStatement(row, now) {
  return (
    "insert or ignore into partner (id, code, name, full_name, tax_code, is_customer, customer_payment_mode, salesperson_id, is_supplier, supplier_kind, supplier_payment_mode, status, created_at, updated_at) values (" +
    [
      quote(row.id),
      quote(row.code),
      quote(row.name),
      quote(row.fullName),
      quote(row.taxCode),
      row.isCustomer ? 1 : 0,
      quote(row.customerPaymentMode),
      quote(row.salespersonId),
      row.isSupplier ? 1 : 0,
      quote(row.supplierKind),
      quote(row.supplierPaymentMode),
      quote(row.status),
      now,
      now,
    ].join(", ") +
    ")"
  );
}

function materialStatement(row, now) {
  return `insert or ignore into material (id, code, name, created_at, updated_at) values (${[
    quote(row.id),
    quote(row.code),
    quote(row.name),
    now,
    now,
  ].join(", ")})`;
}

function employeeStatements(row, now, passwordHash) {
  return [
    `insert or ignore into user (id, name, email, email_verified, image, phone_number, phone_number_verified, created_at, updated_at) values (${[
      quote(row.userId),
      quote(row.name),
      quote(row.email),
      0,
      "NULL",
      quote(row.phone),
      "NULL",
      now,
      now,
    ].join(", ")})`,
    `insert or ignore into account (id, account_id, provider_id, user_id, password, created_at, updated_at) values (${[
      quote(row.accountId),
      quote(row.userId),
      quote("credential"),
      quote(row.userId),
      quote(passwordHash),
      now,
      now,
    ].join(", ")})`,
    `insert or ignore into employee (id, code, name, short_name, email, phone, role, station, use_app, must_change_password, user_id, status, created_at) values (${[
      quote(row.id),
      quote(row.code),
      quote(row.name),
      quote(row.shortName),
      "NULL",
      quote(row.phone),
      quote(row.role),
      "NULL",
      row.useApp,
      1,
      quote(row.userId),
      quote(row.status),
      now,
    ].join(", ")})`,
  ];
}

function productStatement(row, now) {
  return (
    "insert or ignore into product (id, code, name, product_group, print_type, pouch_style, seal_type, closure, features, handle_type, cut_pitch_mm, web_width_mm, finished_width_mm, length_mm, width_mm, thickness_mic, bottom_gusset_mm, side_gusset_mm, size_class, colour, selling_price, created_at, updated_at) values (" +
    [
      quote(row.id),
      quote(row.code),
      quote(row.name),
      quote(row.productGroup),
      quote(row.printType),
      quote(row.pouchStyle),
      quote(row.sealType),
      quote(row.closure),
      quote(JSON.stringify(row.features)),
      quote(row.handleType),
      quote(row.cutPitchMm),
      quote(row.webWidthMm),
      quote(row.finishedWidthMm),
      quote(row.lengthMm),
      quote(row.widthMm),
      quote(row.thicknessMic),
      quote(row.bottomGussetMm),
      quote(row.sideGussetMm),
      quote(row.sizeClass),
      quote(row.colour),
      quote(row.sellingPrice),
      now,
      now,
    ].join(", ") +
    ")"
  );
}

function printToolStatement(row, now) {
  return `insert or ignore into print_tool (id, code, partner_id, product, location, created_at, updated_at) values (${[
    quote(row.id),
    quote(row.code),
    "NULL",
    quote(row.product),
    quote(row.location),
    now,
    now,
  ].join(", ")})`;
}

function allocationStatements(reservations, now) {
  const statements = [];
  for (const reservation of reservations) {
    for (let value = 1; value <= reservation.value; value += 1) {
      statements.push(
        `insert or ignore into code_allocation (series, request_id, value, allocated_at) values (${[
          quote(reservation.series),
          quote(`import:${reservation.series}:${value}`),
          value,
          now,
        ].join(", ")})`,
      );
    }
  }
  return statements;
}

export function importStatements(plan, passwordHash, now = Math.floor(Date.now() / 1000)) {
  const statements = [];
  for (const row of plan.employees.carry) statements.push(...employeeStatements(row, now, passwordHash));
  for (const row of plan.partners.carry) statements.push(partnerStatement(row, now));
  for (const row of plan.materials.carry) statements.push(materialStatement(row, now));
  for (const row of plan.products.carry) statements.push(productStatement(row, now));
  for (const row of plan.printTools.carry) statements.push(printToolStatement(row, now));
  statements.push(...allocationStatements(plan.reservations, now));
  statements.push(
    `insert or ignore into import_marker (id, source, imported_at) values (1, ${quote(IMPORT_MARKER_SOURCE)}, ${now})`,
  );
  return statements;
}
