import { describe, expect, it } from "vitest";

import {
  SupplierError,
  parseSupplierInput,
  supplierChanges,
} from "./supplier.ts";

const base = {
  name: "Công ty Nhựa Minh Long",
  kind: "material",
  term: "immediate",
} as const;

function refusal(run: () => void): string | null {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof SupplierError ? error.code : "not_a_supplier_error";
  }
}

describe("parseSupplierInput", () => {
  it("trims the name and keeps the two attributes", () => {
    expect(
      parseSupplierInput({ name: "  Minh Long  ", kind: "material", term: "credit" }),
    ).toEqual({ name: "Minh Long", kind: "material", term: "credit" });
  });

  it("defaults the term to immediate", () => {
    expect(parseSupplierInput({ name: "Minh Long", kind: "material" })).toEqual({
      name: "Minh Long",
      kind: "material",
      term: "immediate",
    });
  });

  it("accepts the silk shop on credit", () => {
    expect(parseSupplierInput({ name: "Thanh Tùng", kind: "silk", term: "credit" })).toEqual({
      name: "Thanh Tùng",
      kind: "silk",
      term: "credit",
    });
  });

  it("refuses an empty name", () => {
    expect(refusal(() => parseSupplierInput({ name: "   ", kind: "material" }))).toBe(
      "invalid_name",
    );
  });

  it("refuses a kind outside material and silk", () => {
    expect(
      refusal(() => parseSupplierInput({ name: "Minh Long", kind: "cylinder" })),
    ).toBe("invalid_supplier_kind");
  });

  it("refuses a term outside immediate and credit", () => {
    expect(
      refusal(() =>
        parseSupplierInput({ name: "Minh Long", kind: "material", term: "net30" }),
      ),
    ).toBe("invalid_supplier_term");
  });

  it("refuses a silk supplier on immediate", () => {
    expect(
      refusal(() =>
        parseSupplierInput({ name: "Thanh Tùng", kind: "silk", term: "immediate" }),
      ),
    ).toBe("supplier_silk_needs_credit");
  });
});

describe("supplierChanges", () => {
  it("returns one row per changed field", () => {
    expect(supplierChanges(base, { ...base, name: "Minh Long mới" })).toEqual([
      { field: "name", before: "Công ty Nhựa Minh Long", after: "Minh Long mới" },
    ]);
    expect(supplierChanges(base, { ...base, term: "credit" })).toEqual([
      { field: "term", before: "immediate", after: "credit" },
    ]);
  });

  it("returns nothing when no field changes", () => {
    expect(supplierChanges(base, { ...base })).toEqual([]);
  });
});
