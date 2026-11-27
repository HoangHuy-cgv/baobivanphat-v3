import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import type { Env } from "../src/modules/platform/public.ts";
import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = import.meta.glob<ModuleRoutes>("../src/modules/*/routes.ts", { eager: true });

const root = path.resolve(import.meta.dirname, "..");

const RESET_OWNED_TABLES = new Set([
  "blowing_film_sale",
  "blowing_month_close",
  "blowing_output",
  "cash_transfer",
  "cash_voucher",
  "cash_voucher_line",
  "print_job",
  "print_job_line",
  "print_tool",
  "product",
  "product_component",
  "purchase_order",
  "purchase_order_line",
  "receipt",
  "receipt_line",
  "stock_adjustment",
  "stock_ledger_entry",
  "stock_min_stock",
]);

const PRESERVED_TABLES = new Set([
  "account",
  "change_log",
  "code_allocation",
  "delivery",
  "delivery_line",
  "employee",
  "import_marker",
  "material",
  "partner",
  "quotation",
  "quotation_line",
  "sales_line_ledger",
  "sales_order",
  "sales_order_line",
  "session",
  "sign_in_attempt",
  "user",
  "verification",
  "work_order",
  "work_order_flag",
  "work_order_issue",
  "work_order_material",
  "work_order_stage",
  "work_order_step",
  "work_order_step_scrap",
]);

function applyMigrations(db: DatabaseSync): void {
  db.exec("begin");
  for (const name of readdirSync(path.join(root, "drizzle")).filter((file) => file.endsWith(".sql")).sort()) {
    const sql = readFileSync(path.join(root, "drizzle", name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
  db.exec("commit");
}

function envFor(db: DatabaseSync): Env {
  return {
    DB: {
      async batch(statements: { run(): Promise<unknown> }[]) {
        db.exec("begin");
        try {
          const results: unknown[] = [];
          for (const statement of statements) results.push(await statement.run());
          db.exec("commit");
          return results;
        } catch (error) {
          db.exec("rollback");
          throw error;
        }
      },
      prepare(sql: string) {
        const statement = db.prepare(sql);
        const columns = statement.columns().map((column) => column.name);
        const bound = (...params: unknown[]) => {
          const values = params as never[];
          return {
            async first<T>(): Promise<T | null> {
              return (statement.get(...values) as T | undefined) ?? null;
            },
            async run() {
              const info = statement.run(...values);
              return {
                success: true,
                meta: { last_row_id: Number(info.lastInsertRowid), changes: Number(info.changes) },
              };
            },
            async all<T>(): Promise<{ results: T[] }> {
              return { results: statement.all(...values) as T[] };
            },
            async raw() {
              return statement
                .all(...values)
                .map((row) => columns.map((name) => (row as Record<string, unknown>)[name]));
            },
          };
        };
        const unbound = bound();
        return {
          bind: (...params: unknown[]) => bound(...params),
          first: unbound.first,
          run: unbound.run,
          all: unbound.all,
          raw: unbound.raw,
        };
      },
    },
    BETTER_AUTH_URL: "http://localhost",
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
    DEV_SEED_KEY: "test-key",
  } as unknown as Env;
}

function openDatabase(): DatabaseSync {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-seed-"));
  const db = new DatabaseSync(path.join(directory, "seed.sqlite"));
  applyMigrations(db);
  return db;
}

function count(db: DatabaseSync, table: string): number {
  return (db.prepare(`select count(*) as total from ${table}`).get() as { total: number }).total;
}

describe("dev seed guard", () => {
  it("refuses with 409 when the database holds real data", async () => {
    const db = openDatabase();
    db.exec("insert into import_marker (id, source, imported_at) values (1, 'v1-export-2026-10-22', 0)");
    const app = createApp(Object.values(discovered));
    const response = await app.request(
      "/api/dev/seed",
      { method: "POST", headers: { "x-seed-key": "test-key" } },
      envFor(db),
    );
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "real_data_present" });
    db.close();
  });

  it("refuses with 409 on a database holding real data even where no seed key exists", async () => {
    const db = openDatabase();
    db.exec("insert into import_marker (id, source, imported_at) values (1, 'v1-export-2026-10-22', 0)");
    const env = { ...envFor(db), DEV_SEED_KEY: undefined } as unknown as Env;
    const response = await appFor().request("/api/dev/seed", { method: "POST" }, env);
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "real_data_present" });
    db.close();
  });
});

describe("dev seed reset", () => {
  it("clears blowing cash, output, close, and ledger rows through the route", async () => {
    const db = openDatabase();
    db.exec(
      `insert into cash_voucher (id, code, kind, category, account, unit, amount, state, created_by, created_at, updated_at) values ` +
        `('voucher-1', 'PC-2611-001', 'pay', 'operations', 'sacom', 'blowing_machine', 1000, 'posted', 'employee-accountant', 1, 1)`,
    );
    db.exec(
      `insert into blowing_month_close (month, revenue, cost, result, vp_share, tn_share, closed_by, closed_at) values ` +
        `('2026-11', 1000, 0, 1000, 500, 500, 'employee-director', 1)`,
    );
    db.exec(
      `insert into blowing_output (id, code, material_id, quantity_micros, unit, warehouse, note, created_by, created_at) values ` +
        `('output-1', 'SL-2611-001', 'material-1', 1000000, 'kg', 'blowing_machine', null, 'employee-accountant', 1)`,
    );
    db.exec(
      `insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ` +
        `('ledger-1', 'production_in', 'material-1', null, 'blowing_machine', 'kg', 1000000, 'blowing_output', 'output-1', null, 'employee-accountant', 1)`,
    );

    const response = await appFor().request(
      "/api/dev/seed",
      { method: "POST", headers: { "x-seed-key": "test-key" } },
      envFor(db),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      stockLedgerEntriesCleared: 1,
      cashDocumentsCleared: { voucherLines: 0, vouchers: 1, transfers: 0, filmSales: 0, monthCloses: 1 },
      inventoryDocumentsCleared: { adjustments: 0, outputs: 1, minStocks: 0 },
      supplierDocumentsCleared: { purchaseOrders: 0, printJobs: 0 },
    });
    for (const table of ["cash_voucher", "blowing_month_close", "blowing_output", "stock_ledger_entry"]) {
      expect(count(db, table), table).toBe(0);
    }
    db.close();
  });

  it("classifies every migrated table as reset-owned or deliberately preserved", () => {
    const db = openDatabase();
    const tables = db.prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string }[];
    expect(tables.map((table) => table.name).filter((name) => !RESET_OWNED_TABLES.has(name) && !PRESERVED_TABLES.has(name))).toEqual([]);
    db.close();
  });
});

function appFor() {
  return createApp(Object.values(discovered));
}
