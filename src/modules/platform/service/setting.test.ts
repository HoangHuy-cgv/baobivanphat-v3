import { describe, expect, it } from "vitest";

import { dateOnly, parseVatPeriod, rateOn } from "./setting.ts";

describe("parseVatPeriod", () => {
  it("accepts a whole rate and an ISO date", () => {
    expect(parseVatPeriod({ vatRate: 10, effectiveFrom: "2027-01-01" })).toEqual({
      rate: 10,
      effectiveFrom: "2027-01-01",
    });
  });

  it("refuses a fractional rate, a missing date, or a malformed date", () => {
    expect(parseVatPeriod({ vatRate: 8.5, effectiveFrom: "2027-01-01" })).toBeNull();
    expect(parseVatPeriod({ vatRate: 101, effectiveFrom: "2027-01-01" })).toBeNull();
    expect(parseVatPeriod({ vatRate: 10 })).toBeNull();
    expect(parseVatPeriod({ vatRate: 10, effectiveFrom: "01/01/2027" })).toBeNull();
    expect(parseVatPeriod(null)).toBeNull();
  });
});

describe("rateOn", () => {
  const periods = [
    { effectiveFrom: "2020-01-01", rate: 10 },
    { effectiveFrom: "2027-01-01", rate: 8 },
  ];

  it("uses the rate in force on the document date and falls back to the default", () => {
    expect(rateOn(periods, "2026-12-31")).toBe(10);
    expect(rateOn(periods, "2027-01-01")).toBe(8);
    expect(rateOn([], "2026-12-31")).toBe(8);
  });

  it("reads a timestamp as the Vietnam calendar date", () => {
    expect(dateOnly(new Date("2026-12-31T18:00:00Z"))).toBe("2027-01-01");
  });
});
