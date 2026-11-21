import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

const directory = path.resolve(import.meta.dirname, "../../../../drizzle");

function files(): string[] {
  return readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

function applyFile(db: DatabaseSync, name: string): void {
  const source = readFileSync(path.join(directory, name), "utf8");
  for (const statement of source.split("--> statement-breakpoint")) {
    const sql = statement.trim();
    if (sql !== "") db.exec(sql);
  }
}

function through(db: DatabaseSync, last: number): void {
  for (const name of files()) {
    if (Number(name.slice(0, 4)) > last) continue;
    applyFile(db, name);
  }
}

function order(db: DatabaseSync, overrides: Record<string, string | number | null> = {}): string {
  const row = {
    id: "wo-1",
    code: "SX-2611-001",
    origin: "sales",
    sales_order_id: "order-1",
    sales_order_line_id: "line-1",
    product_id: "product-1",
    product_name: "Tui",
    product_group: "laminated_pouch",
    print_type: "rotogravure",
    route: "in_house",
    quantity_micros: 1_000_000_000,
    state: "draft",
    note: null,
    rework_of_id: null,
    created_by: "employee-1",
    created_at: 10,
    approved_at: null,
    done_at: null,
    updated_at: 10,
    ...overrides,
  };
  const columns = Object.keys(row);
  const marks = columns.map(() => "?").join(", ");
  db.prepare(`insert into work_order (${columns.join(", ")}) values (${marks})`).run(
    ...columns.map((column) => row[column as keyof typeof row]),
  );
  return String(row.id);
}

describe("production migration", () => {
  it("creates the five work order tables", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 42);
    const rows = db
      .prepare("select name from sqlite_master where type = 'table' and name like 'work_order%' order by name")
      .all() as { name: string }[];
    expect(rows.map((row) => row.name)).toEqual([
      "work_order",
      "work_order_issue",
      "work_order_material",
      "work_order_step",
      "work_order_step_scrap",
    ]);
  });

  it("refuses a sales work order with no sales line and a stock run that is not tui_ngcs", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 42);
    expect(() => order(db, { sales_order_id: null, sales_order_line_id: null })).toThrow();
    expect(() =>
      order(db, {
        id: "wo-2",
        code: "SX-2611-002",
        origin: "stock",
        sales_order_id: null,
        sales_order_line_id: null,
        product_group: "laminated_pouch",
      }),
    ).toThrow();
    expect(() =>
      order(db, {
        id: "wo-3",
        code: "SX-2611-003",
        origin: "stock",
        sales_order_id: null,
        sales_order_line_id: null,
        product_group: "tui_ngcs",
      }),
    ).not.toThrow();
  });

  it("refuses a done step that never recorded its scrap weigh", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 42);
    const id = order(db);
    db.exec(
      `insert into work_order_step (id, work_order_id, step, sequence, state, good_micros, scrap_recorded, waste_warning) ` +
        `values ('step-1', '${id}', 'cut', 1, 'done', 900000000, 1, 0)`,
    );
    expect(() =>
      db.exec(
        `insert into work_order_step (id, work_order_id, step, sequence, state, good_micros, scrap_recorded, waste_warning) ` +
          `values ('step-2', '${id}', 'fit_tag', 2, 'done', 0, 0, 0)`,
      ),
    ).toThrow();
    db.exec(
      `insert into work_order_step (id, work_order_id, step, sequence, state, good_micros, scrap_recorded, waste_warning) ` +
        `values ('step-3', '${id}', 'fit_tag', 3, 'done', 0, 1, 0)`,
    );
  });

  it("accepts a work_order ledger reference, refuses another, and keeps the ledger append-only", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 42);
    const insert = (id: string, reference: string) =>
      db.exec(
        `insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, created_by, created_at) ` +
          `values ('${id}', 'issue', 'material-1', null, 'van_phat', 'meter', -1000000, '${reference}', 'wo-1', 'employee-1', 10)`,
      );
    insert("ledger-1", "work_order");
    expect(() => insert("ledger-2", "bogus")).toThrow();
    expect(() =>
      db.exec("update stock_ledger_entry set quantity_micros = -2000000 where id = 'ledger-1'"),
    ).toThrow("append only");
    expect(() => db.exec("delete from stock_ledger_entry where id = 'ledger-1'")).toThrow("append only");
  });
});
