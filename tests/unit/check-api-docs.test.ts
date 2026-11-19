import { describe, expect, it } from "vitest";

import { topLevelKeys } from "../../scripts/check-api-docs.mjs";

describe("topLevelKeys", () => {
  it("collects a shorthand field", () => {
    const result = topLevelKeys("{ id, paid, }");
    expect(result.keys).toEqual(["id", "paid"]);
    expect(result.spreads).toEqual([]);
  });

  it("collects an assigned field and ignores a nested object's fields", () => {
    const result = topLevelKeys("{ id, supplier: { name, code }, total: 1 }");
    expect(result.keys).toEqual(["id", "supplier", "total"]);
  });

  it("reports a spread instead of silently skipping its fields", () => {
    const result = topLevelKeys("{ ...base, id }");
    expect(result.spreads).toEqual(["...base"]);
    expect(result.keys).toEqual(["id"]);
  });

  it("reads a ternary value as one field, with no phantom key", () => {
    const result = topLevelKeys("{ label: flag ? first : second, id }");
    expect(result.keys).toEqual(["label", "id"]);
  });

  it("ignores a comma and a colon inside a string", () => {
    const result = topLevelKeys('{ note: "a, b: c", id }');
    expect(result.keys).toEqual(["note", "id"]);
  });

  it("does not treat a method or an array element as a field", () => {
    const result = topLevelKeys("{ lines: [1, 2], run() { return 1 }, id }");
    expect(result.keys).toEqual(["lines", "id"]);
  });
});
