import { describe, expect, it } from "vitest";

import {
  SupplierError,
  parseSupplierInput,
  supplierChanges,
} from "./supplier.ts";

const base = {
  name: "Công ty Nhựa Minh Long",
  kind: "material",
  paymentMode: "prepaid",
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
      parseSupplierInput({ name: "  Minh Long  ", kind: "material", paymentMode: "postpaid" }),
    ).toEqual({ name: "Minh Long", kind: "material", paymentMode: "postpaid" });
  });

  it("defaults the payment mode to prepaid", () => {
    expect(parseSupplierInput({ name: "Minh Long", kind: "material" })).toEqual({
      name: "Minh Long",
      kind: "material",
      paymentMode: "prepaid",
    });
  });

  it("accepts the silk shop on postpaid", () => {
    expect(
      parseSupplierInput({ name: "Thanh Tùng", kind: "silk", paymentMode: "postpaid" }),
    ).toEqual({ name: "Thanh Tùng", kind: "silk", paymentMode: "postpaid" });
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

  it("refuses a payment mode outside prepaid and postpaid", () => {
    expect(
      refusal(() =>
        parseSupplierInput({ name: "Minh Long", kind: "material", paymentMode: "net30" }),
      ),
    ).toBe("invalid_payment_mode");
  });

  it("refuses a legacy supplier term", () => {
    expect(
      refusal(() =>
        parseSupplierInput({ name: "Minh Long", kind: "material", paymentMode: "credit" }),
      ),
    ).toBe("invalid_payment_mode");
  });

  it("refuses a silk supplier on prepaid", () => {
    expect(
      refusal(() =>
        parseSupplierInput({ name: "Thanh Tùng", kind: "silk", paymentMode: "prepaid" }),
      ),
    ).toBe("supplier_silk_needs_postpaid");
  });
});

describe("supplierChanges", () => {
  it("returns one row per changed field", () => {
    expect(supplierChanges(base, { ...base, name: "Minh Long mới" })).toEqual([
      { field: "name", before: "Công ty Nhựa Minh Long", after: "Minh Long mới" },
    ]);
    expect(supplierChanges(base, { ...base, paymentMode: "postpaid" })).toEqual([
      { field: "payment_mode", before: "prepaid", after: "postpaid" },
    ]);
  });

  it("returns nothing when no field changes", () => {
    expect(supplierChanges(base, { ...base })).toEqual([]);
  });
});
