import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { declaredTables, missingColumns } from "../../scripts/control-v3/schema.mjs";

const expected = [
  { table: "sales_order", columns: ["id", "vat_rate"] },
  { table: "employee", columns: ["id"] },
];

const withoutVatRate = [
  { table: "sales_order", column: "id" },
  { table: "employee", column: "id" },
];

describe("schema drift", () => {
  it("names a column the code reads and the database lacks as table.column", () => {
    expect(missingColumns(expected, withoutVatRate)).toEqual(["sales_order.vat_rate"]);
  });

  it("ignores a column the database has and the code does not read", () => {
    expect(
      missingColumns(expected, [
        { table: "sales_order", column: "id" },
        { table: "sales_order", column: "vat_rate" },
        { table: "sales_order", column: "legacy_rate" },
        { table: "employee", column: "id" },
      ]),
    ).toEqual([]);
  });

  it("ignores a table the database has and the code does not declare", () => {
    expect(
      missingColumns(expected, [
        { table: "sales_order", column: "id" },
        { table: "sales_order", column: "vat_rate" },
        { table: "employee", column: "id" },
        { table: "audit_log", column: "id" },
      ]),
    ).toEqual([]);
  });

  it("names every column of a table the database never created, sorted", () => {
    expect(missingColumns([{ table: "employee", columns: ["phone", "id"] }], [])).toEqual([
      "employee.id",
      "employee.phone",
    ]);
  });

  it("reads sales_order.vat_rate out of the schema file main ships", () => {
    const source = readFileSync(new URL("../../src/modules/sales/schema.ts", import.meta.url), "utf8");
    const salesOrder = declaredTables(source).find((table) => table.table === "sales_order");
    expect(salesOrder?.columns).toContain("vat_rate");
  });

  it("refuses a schema source it cannot read instead of passing it", () => {
    expect(() => declaredTables('sqliteTable("sales_order", { id: text("id"), vatRate: columnSet });')).toThrow(
      'cannot read column "vatRate" of table "sales_order"',
    );
  });
});
