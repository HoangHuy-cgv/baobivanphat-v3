import { describe, expect, it } from "vitest";

import {
  CustomerError,
  assertPaymentModeMove,
  customerChanges,
  parseCustomerInput,
  statusChange,
} from "./customer.ts";

const base = { name: "Công ty An Phát", paymentMode: "prepaid", salespersonId: null } as const;

function refusal(run: () => void): string | null {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof CustomerError ? error.code : "not_a_customer_error";
  }
}

describe("payment mode", () => {
  it("moves a prepaid customer to postpaid", () => {
    expect(refusal(() => assertPaymentModeMove("prepaid", "postpaid"))).toBeNull();
  });

  it("keeps a customer on the same mode", () => {
    expect(refusal(() => assertPaymentModeMove("postpaid", "postpaid"))).toBeNull();
  });

  it("refuses a postpaid customer moving back to prepaid", () => {
    expect(refusal(() => assertPaymentModeMove("postpaid", "prepaid"))).toBe("payment_mode_one_way");
  });
});

describe("parseCustomerInput", () => {
  it("trims the name and keeps a missing salesperson empty", () => {
    expect(parseCustomerInput({ name: "  An Phát  ", paymentMode: "prepaid" })).toEqual({
      name: "An Phát",
      paymentMode: "prepaid",
      salespersonId: null,
    });
  });

  it("refuses an empty name", () => {
    expect(refusal(() => parseCustomerInput({ name: "   ", paymentMode: "prepaid" }))).toBe(
      "invalid_name",
    );
  });

  it("refuses an unknown payment mode", () => {
    expect(refusal(() => parseCustomerInput({ name: "An Phát", paymentMode: "credit" }))).toBe(
      "invalid_payment_mode",
    );
  });

  it("refuses an empty salesperson id", () => {
    expect(
      refusal(() => parseCustomerInput({ name: "An Phát", paymentMode: "prepaid", salespersonId: " " })),
    ).toBe("invalid_salesperson");
  });
});

describe("customerChanges", () => {
  it("returns one row per changed field", () => {
    expect(customerChanges(base, { ...base, name: "An Phát mới" })).toEqual([
      { field: "name", before: "Công ty An Phát", after: "An Phát mới" },
    ]);
    expect(customerChanges(base, { ...base, paymentMode: "postpaid" })).toEqual([
      { field: "payment_mode", before: "prepaid", after: "postpaid" },
    ]);
  });

  it("returns nothing when no field changes", () => {
    expect(customerChanges(base, { ...base })).toEqual([]);
  });

  it("leaves an empty before value empty", () => {
    expect(customerChanges(base, { ...base, salespersonId: "employee-1" })).toEqual([
      { field: "salesperson_id", before: null, after: "employee-1" },
    ]);
  });
});

describe("statusChange", () => {
  it("writes one row when a customer is deactivated", () => {
    expect(statusChange("active", "inactive")).toEqual({
      field: "status",
      before: "active",
      after: "inactive",
    });
  });

  it("writes nothing when the status already matches", () => {
    expect(statusChange("inactive", "inactive")).toBeNull();
  });
});
