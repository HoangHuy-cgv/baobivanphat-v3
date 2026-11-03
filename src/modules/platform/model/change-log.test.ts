import { describe, expect, it } from "vitest";

import { ChangeLogError, assertChangeEntry, isEdit } from "./change-log.ts";

describe("change log entry", () => {
  it("keeps an edit of one field with its actor-facing values", () => {
    const entry = assertChangeEntry({
      entity: " sales_order ",
      entityId: "so-1",
      field: "unit_price_vnd",
      before: "1000",
      after: "1200",
    });
    expect(entry.entity).toBe("sales_order");
    expect(entry.field).toBe("unit_price_vnd");
    expect(entry.before).toBe("1000");
    expect(entry.after).toBe("1200");
    expect(entry.reason).toBeNull();
  });

  it("carries a reason when the rule asks for one", () => {
    const entry = assertChangeEntry({
      entity: "sales_order_line",
      entityId: "line-1",
      field: "quantity",
      before: "100",
      after: "120",
      reason: "customer added 20",
    });
    expect(entry.reason).toBe("customer added 20");
  });

  it("refuses a row that names no entity, no id, or no field", () => {
    const base = { entity: "sales_order", entityId: "so-1", field: "state", before: null, after: "sale" };
    expect(() => assertChangeEntry({ ...base, entity: " " })).toThrow(ChangeLogError);
    expect(() => assertChangeEntry({ ...base, entityId: "" })).toThrow(ChangeLogError);
    expect(() => assertChangeEntry({ ...base, field: "" })).toThrow(ChangeLogError);
  });

  it("treats an unchanged value as no edit", () => {
    expect(isEdit({ before: "1000", after: "1000" })).toBe(false);
    expect(isEdit({ before: null, after: null })).toBe(false);
    expect(isEdit({ before: null, after: "" })).toBe(true);
    expect(isEdit({ before: "1000", after: "1200" })).toBe(true);
  });
});
