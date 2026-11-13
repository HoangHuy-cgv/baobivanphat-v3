import { describe, expect, it } from "vitest";

import { parseVatRate } from "./setting.ts";

describe("parseVatRate", () => {
  it("accepts a whole rate from 0 to 100", () => {
    expect(parseVatRate({ vatRate: 8 })).toBe(8);
    expect(parseVatRate({ vatRate: 0 })).toBe(0);
    expect(parseVatRate({ vatRate: 100 })).toBe(100);
  });

  it("refuses a fractional, out of range, or non numeric rate", () => {
    expect(parseVatRate({ vatRate: 8.5 })).toBeNull();
    expect(parseVatRate({ vatRate: -1 })).toBeNull();
    expect(parseVatRate({ vatRate: 101 })).toBeNull();
    expect(parseVatRate({ vatRate: "8" })).toBeNull();
    expect(parseVatRate({})).toBeNull();
    expect(parseVatRate(null)).toBeNull();
  });
});
