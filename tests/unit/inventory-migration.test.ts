import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

const directory = path.resolve(import.meta.dirname, "../../drizzle");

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

function ledger(db: DatabaseSync, input: { id: string; move: string; referenceType: string; referenceId: string }): void {
  db.exec(
    `insert into stock_ledger_entry (id, move, material_id, product_id, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ` +
      `('${input.id}', '${input.move}', 'material-1', null, 'meter', 1000000, '${input.referenceType}', '${input.referenceId}', null, 'employee-accountant', 10)`,
  );
}

describe("inventory migration", () => {
  it("backfills the warehouse from the purchase order of a receipt and defaults the rest", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 39);
    db.exec(
      "insert into purchase_order (id, code, origin, supplier_id, unit, created_by, created_at, updated_at) values ('po-1', 'PO-2611-001', 'stock', 'supplier-1', 'blowing_machine', 'employee-accountant', 1, 1)",
    );
    db.exec(
      "insert into receipt (id, code, purchase_order_id, state, posted_at, created_by, created_at, updated_at) values ('receipt-1', 'PN-2611-001', 'po-1', 'receipt_done', 5, 'employee-accountant', 5, 5)",
    );
    ledger(db, { id: "ledger-receipt", move: "receipt", referenceType: "receipt", referenceId: "receipt-1" });
    ledger(db, { id: "ledger-print", move: "print_writeoff", referenceType: "print_job", referenceId: "job-1" });
    ledger(db, { id: "ledger-production", move: "production_in", referenceType: "receipt", referenceId: "missing-receipt" });

    applyFile(db, "0040_inventory_stock.sql");

    const rows = db
      .prepare("select id, warehouse from stock_ledger_entry order by id")
      .all() as { id: string; warehouse: string }[];
    expect(rows).toEqual([
      { id: "ledger-print", warehouse: "van_phat" },
      { id: "ledger-production", warehouse: "van_phat" },
      { id: "ledger-receipt", warehouse: "blowing_machine" },
    ]);
  });

  it("accepts an adjustment reference and still refuses an unknown one", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 39);
    applyFile(db, "0040_inventory_stock.sql");
    db.exec(
      "insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ('ledger-adjust', 'adjustment', 'material-1', null, 'van_phat', 'meter', 1000000, 'adjustment', 'adjustment-1', null, 'employee-accountant', 10)",
    );
    expect(() =>
      db.exec(
        "insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ('ledger-bad', 'adjustment', 'material-1', null, 'van_phat', 'meter', 1000000, 'delivery', 'delivery-1', null, 'employee-accountant', 10)",
      ),
    ).toThrow();
  });

  it("adds the nullable min stock and the adjustment table", () => {
    const db = new DatabaseSync(":memory:");
    through(db, 39);
    applyFile(db, "0040_inventory_stock.sql");
    db.exec(
      "insert into material (id, code, name, status, created_at, updated_at) values ('material-1', 'NVL-00001', 'Mang PET', 'active', 1, 1)",
    );
    expect(db.prepare("select min_stock from material where id = 'material-1'").get()).toEqual({ min_stock: null });
    const columns = db
      .prepare("select name from pragma_table_info('stock_adjustment')")
      .all() as { name: string }[];
    expect(columns.map((column) => column.name)).toContain("delta_micros");
  });
});
