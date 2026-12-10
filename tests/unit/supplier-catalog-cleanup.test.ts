import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

const ACTIVE = [
  "TRANG TÍN",
  "KIẾN TÂM",
  "TUỆ NHI",
  "ANH TÙNG",
  "SUNGDO",
  "DONG YUN",
  "TIẾN PHÁT",
  "KIM MINH",
  "VÒI ACCESS",
  "TẠ MINH",
  "DAO LINH ĐẠT THÀNH",
];
const RETIRED = [
  "MỘC ẤN",
  "BAO BÌ AB",
  "XANH DƯƠNG",
  "HẢI ÂU",
  "ĐÔNG VÂN MIỀN NAM",
];

function applyFile(db: DatabaseSync, name: string): void {
  const source = readFileSync(
    path.resolve(import.meta.dirname, "../../drizzle", name),
    "utf8",
  );
  for (const statement of source.split("--> statement-breakpoint")) {
    const sql = statement.trim();
    if (sql !== "") db.exec(sql);
  }
}

describe("supplier catalog cleanup", () => {
  it("retires the five dropped suppliers and keeps the three groups active", () => {
    const db = new DatabaseSync(":memory:");
    db.exec(
      "CREATE TABLE `partner` (`name` text NOT NULL, `is_supplier` integer NOT NULL, `status` text NOT NULL)",
    );
    for (const name of [...ACTIVE, ...RETIRED]) {
      db.exec(
        `INSERT INTO \`partner\` (\`name\`, \`is_supplier\`, \`status\`) VALUES ('${name}', 1, 'active')`,
      );
    }

    applyFile(db, "0061_supplier_catalog_cleanup.sql");

    const rows = db
      .prepare("select name, status from `partner` order by name")
      .all() as {
      name: string;
      status: string;
    }[];
    expect(
      rows
        .filter((row) => row.status === "inactive")
        .map((row) => row.name)
        .sort(),
    ).toEqual([...RETIRED].sort());
    expect(
      rows
        .filter((row) => row.status === "active")
        .map((row) => row.name)
        .sort(),
    ).toEqual([...ACTIVE].sort());
  });
});

describe("migration 0067 printed_film backfill", () => {
  it("rebuilds the kind constraint and backfills the film suppliers", () => {
    const db = new DatabaseSync(":memory:");
    applyFileUpTo0066(db);
    const insert = (id: string, code: string, name: string, nameKey: string) =>
      db.exec(
        `INSERT INTO partner (id, code, name, name_key, is_customer, payment_mode, is_supplier, supplier_kind, brands_json, status, created_at, updated_at) VALUES ('${id}', '${code}', '${name}', '${nameKey}', 0, 'postpaid', 1, 'material', '[]', 'active', 1, 1)`,
      );
    insert("p1", "NCC1", "Trang Tín", "trang tín");
    insert("p2", "NCC2", "KIẾN TÂM", "kien tam");
    insert("p3", "NCC3", "Tuệ Nhi", "tuệ nhi");
    insert("p4", "NCC4", "Bách Sinh", "bach sinh");
    insert("p5", "NCC5", "SUNGDO", "sungdo");

    applyFile(db, "0067_supplier_kind_printed_film.sql");

    const rows = db
      .prepare("select id, supplier_kind from partner order by id")
      .all() as { id: string; supplier_kind: string }[];
    expect(rows).toEqual([
      { id: "p1", supplier_kind: "printed_film" },
      { id: "p2", supplier_kind: "printed_film" },
      { id: "p3", supplier_kind: "printed_film" },
      { id: "p4", supplier_kind: "printed_film" },
      { id: "p5", supplier_kind: "material" },
    ]);
  });
});

function applyFileUpTo0066(db: DatabaseSync): void {
  const dir = path.resolve(import.meta.dirname, "../../drizzle");
  for (const name of readdirSync(dir)
    .filter((entry) => entry.endsWith(".sql"))
    .sort()) {
    if (name >= "0067_") break;
    applyFile(db, name);
  }
}
