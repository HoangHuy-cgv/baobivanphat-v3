import { describe, expect, it } from "vitest";

import {
  parseQuantityMicros,
  proratedRequirement,
  productUnit,
  stepPlan,
  terminalStep,
  theoreticalBagsMicros,
  unusedMicros,
  wasteWarning,
  ProductionError,
} from "./production.ts";

const base = {
  origin: "sales" as const,
  productGroup: "laminated_pouch",
  route: "in_house",
  closure: "open",
  handleType: "none",
  hasTag: false,
};

describe("work step plan", () => {
  it("runs cut then the accessories of an in-house pouch", () => {
    expect(stepPlan({ ...base, closure: "spout", handleType: "fit_handle", hasTag: true })).toEqual([
      "cut",
      "fit_spout",
      "fit_handle",
      "fit_tag",
    ]);
    expect(terminalStep(stepPlan(base))).toBe("cut");
  });

  it("runs one laminate step for a roll", () => {
    expect(stepPlan({ ...base, productGroup: "laminated_roll", route: null })).toEqual(["laminate"]);
  });

  it("runs cut for a stock replenishment run", () => {
    expect(stepPlan({ ...base, origin: "stock", productGroup: "tui_ngcs" })).toEqual(["cut"]);
  });

  it("refuses a laminated pouch with no route", () => {
    expect(() => stepPlan({ ...base, route: null })).toThrow(ProductionError);
    expect(() => stepPlan({ ...base, route: null })).toThrow("needs its route");
  });

  it("refuses a plan with no workshop step", () => {
    expect(() => stepPlan({ ...base, route: "trading" })).toThrow("no workshop step");
  });
});

describe("quantities", () => {
  it("keeps a piece quantity whole and allows metres to carry decimals", () => {
    expect(parseQuantityMicros("1000", "piece")).toBe(1_000_000_000);
    expect(() => parseQuantityMicros("1.5", "piece")).toThrow("whole number");
    expect(parseQuantityMicros("1200.5", "meter")).toBe(1_200_500_000);
    expect(parseQuantityMicros("0", "meter", true)).toBe(0);
    expect(() => parseQuantityMicros("0", "meter")).toThrow("above zero");
  });

  it("reads the product unit from the product group", () => {
    expect(productUnit("laminated_roll")).toBe("meter");
    expect(productUnit("single_film_pouch")).toBe("kg");
    expect(productUnit("tui_ngcs")).toBe("piece");
  });

  it("prorates the plan by the produced output", () => {
    expect(proratedRequirement(1_200_000_000, 900_000_000, 1_000_000_000)).toBe(1_080_000_000);
    expect(proratedRequirement(1_200_000_000, 0, 1_000_000_000)).toBe(0);
    expect(unusedMicros(1_200_000_000, 1_080_000_000)).toBe(120_000_000);
    expect(unusedMicros(1_000, 1_080)).toBe(0);
  });
});

describe("waste", () => {
  it("computes theoretical bags from the cut pitch", () => {
    expect(theoreticalBagsMicros(1_000_000_000, 100)).toBe(10_000_000_000);
  });

  it("flags waste above two percent and never below", () => {
    expect(wasteWarning(10_000_000_000, 9_800_000_000)).toBe(false);
    expect(wasteWarning(10_000_000_000, 9_799_999_999)).toBe(true);
    expect(wasteWarning(0, 0)).toBe(false);
  });
});
