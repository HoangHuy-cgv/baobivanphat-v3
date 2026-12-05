import { describe, expect, it } from "vitest";
import { formatTableMoney } from "./format.ts";

describe("formatTableMoney", () => {
  it("returns null for zero, null, undefined, and NaN", () => {
    expect(formatTableMoney(0)).toBeNull();
    expect(formatTableMoney(null)).toBeNull();
    expect(formatTableMoney(undefined)).toBeNull();
    expect(formatTableMoney(Number.NaN)).toBeNull();
  });

  it("formats positive and negative amounts with vi-VN grouping", () => {
    expect(formatTableMoney(9720000)).toBe("9.720.000");
    expect(formatTableMoney(-120000000)).toBe("-120.000.000");
  });
});
