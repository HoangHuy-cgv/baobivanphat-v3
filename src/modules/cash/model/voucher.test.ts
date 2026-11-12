import { describe, expect, it } from "vitest";

import {
  ACCOUNTS,
  MoneyError,
  assertAllocationsWithinAmount,
  computeUnallocatedAmount,
  initialVoucherState,
  parseAccount,
  parseVoucherAmount,
} from "./voucher.ts";

describe("money voucher model", () => {
  it("rejects zero or negative voucher amounts", () => {
    expect(() => parseVoucherAmount(0)).toThrow(MoneyError);
    expect(() => parseVoucherAmount(-100)).toThrow(MoneyError);
    expect(() => parseVoucherAmount(12.5)).toThrow(MoneyError);
    expect(parseVoucherAmount("500000")).toBe(500_000);
  });

  it("enforces allocation sums <= voucher amount", () => {
    expect(
      assertAllocationsWithinAmount(1_000_000, [{ allocatedAmount: 600_000 }, { allocatedAmount: 400_000 }]),
    ).toBe(1_000_000);
    expect(() =>
      assertAllocationsWithinAmount(1_000_000, [{ allocatedAmount: 600_000 }, { allocatedAmount: 500_000 }]),
    ).toThrow(MoneyError);
    expect(() =>
      assertAllocationsWithinAmount(1_000_000, [{ allocatedAmount: 600_000 }, { allocatedAmount: 500_000 }]),
    ).toThrow("exceeds voucher amount");
  });

  it("subtracts allocated lines and posted refund lines from unallocated advance", () => {
    expect(computeUnallocatedAmount(2_000_000, 1_200_000, 300_000)).toBe(500_000);
    expect(computeUnallocatedAmount(500_000, 500_000, 0)).toBe(0);
  });

  it("routes initial voucher state cleanly by creator role and category", () => {
    expect(initialVoucherState("sales", "customer_receipt")).toBe("draft");
    expect(initialVoucherState("accountant", "customer_receipt")).toBe("posted");
    expect(initialVoucherState("accountant", "customer_refund")).toBe("draft");
    expect(initialVoucherState("director", "customer_refund")).toBe("posted");
  });

  it("validates supported bank/cash accounts", () => {
    expect([...ACCOUNTS]).toEqual(["sacom", "acb", "vietcom", "cash"]);
    expect(parseAccount("sacom")).toBe("sacom");
    expect(parseAccount("cash")).toBe("cash");
    expect(() => parseAccount("momo")).toThrow(MoneyError);
  });
});
