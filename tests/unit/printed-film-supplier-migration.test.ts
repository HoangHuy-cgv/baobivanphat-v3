import { readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

function apply0067(db: DatabaseSync): void {
  const source = readFileSync(
    path.resolve(
      import.meta.dirname,
      "../../drizzle/0067_supplier_printed_film_kind.sql",
    ),
    "utf8",
  );
  for (const statement of source.split("--> statement-breakpoint")) {
    const sql = statement.trim();
    if (sql !== "") db.exec(sql);
  }
}

function seed(db: DatabaseSync): void {
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec(`CREATE TABLE partner (
    id text PRIMARY KEY NOT NULL, code text NOT NULL, name text NOT NULL,
    name_key text, full_name text, tax_code text, contact_name text,
    contact_phone text, shipping_address text, is_customer integer NOT NULL,
    payment_mode text NOT NULL, salesperson_id text, is_supplier integer NOT NULL,
    supplier_kind text, brands_json text DEFAULT '[]' NOT NULL,
    status text DEFAULT 'active' NOT NULL, created_at integer NOT NULL,
    updated_at integer NOT NULL,
    CONSTRAINT "partner_kind_allowed" CHECK("supplier_kind" in ('material', 'silk')),
    CONSTRAINT "partner_silk_credit" CHECK("supplier_kind" <> 'silk' or "payment_mode" = 'credit')
  )`);
  db.exec(`CREATE TABLE print_tool (
    id text PRIMARY KEY NOT NULL, code text NOT NULL, partner_id text,
    product text NOT NULL, location text NOT NULL,
    created_at integer NOT NULL, updated_at integer NOT NULL
  )`);
  const insert = db.prepare(
    "INSERT INTO partner (id, code, name, name_key, is_customer, is_supplier, supplier_kind, payment_mode, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)",
  );
  const rows: Array<
    [
      string,
      string,
      string,
      string | null,
      number,
      number,
      string | null,
      string,
    ]
  > = [
    ["p1", "NCC1", "TRANG TÍN", "trang tín", 0, 1, "material", "postpaid"],
    ["p2", "NCC2", "KIẾN TÂM", "kiến tâm", 0, 1, "material", "postpaid"],
    ["p3", "NCC3", "TUỆ NHI", "tuệ nhi", 0, 1, "material", "prepaid"],
    ["p4", "NCC4", "Bạch Sinh", "bạch sinh", 0, 1, "material", "postpaid"],
    ["p5", "NCC5", "SUNGDO", "sungdo", 0, 1, "material", "postpaid"],
    ["p6", "NCC6", "ANH TÙNG", "anh tùng", 0, 1, "silk", "credit"],
    ["p7", "KH1", "Khách A", "khách a", 1, 0, null, "postpaid"],
  ];
  for (const row of rows) insert.run(...row);
  db.exec(
    "INSERT INTO print_tool (id, code, partner_id, product, location, created_at, updated_at) VALUES ('t1', 'TT1', 'p1', 'Khuôn A', 'trang_tin', 1, 1)",
  );
}

describe("migration 0067 printed_film supplier kind", () => {
  it("backfills the film trio plus Bạch Sinh and keeps silk/material untouched", () => {
    const db = new DatabaseSync(":memory:");
    seed(db);
    apply0067(db);
    const kinds = new Map(
      (
        db
          .prepare("select id, supplier_kind from partner order by id")
          .all() as { id: string; supplier_kind: string | null }[]
      ).map((row) => [row.id, row.supplier_kind]),
    );
    expect(kinds.get("p1")).toBe("printed_film");
    expect(kinds.get("p2")).toBe("printed_film");
    expect(kinds.get("p3")).toBe("printed_film");
    expect(kinds.get("p4")).toBe("printed_film");
    expect(kinds.get("p5")).toBe("material");
    expect(kinds.get("p6")).toBe("silk");
    expect(kinds.get("p7")).toBeNull();
    const tool = db
      .prepare("select partner_id from print_tool where id = 't1'")
      .get() as { partner_id: string };
    expect(tool.partner_id).toBe("p1");
    db.close();
  });

  it("accepts printed_film inserts and rejects unknown kinds", () => {
    const db = new DatabaseSync(":memory:");
    seed(db);
    apply0067(db);
    const insert = db.prepare(
      "INSERT INTO partner (id, code, name, is_customer, is_supplier, supplier_kind, payment_mode, created_at, updated_at) VALUES (?, ?, ?, 0, 1, ?, 'postpaid', 1, 1)",
    );
    expect(() =>
      insert.run("p8", "NCC8", "Màng In Mới", "printed_film"),
    ).not.toThrow();
    expect(() => insert.run("p9", "NCC9", "Lạ", "cylinder")).toThrow();
    expect(() =>
      db
        .prepare("UPDATE partner SET payment_mode = 'prepaid' WHERE id = 'p6'")
        .run(),
    ).toThrow();
    db.close();
  });
});
