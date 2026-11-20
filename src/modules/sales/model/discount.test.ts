import { describe, expect, it } from "vitest";

import { discountAmountForGoods, discountedOrderTotal, settlementTotal } from "./order.ts";

describe("Tiền giảm giá khách quen trên tiền hàng", () => {
  it("làm tròn xuống đồng theo điểm cơ bản", () => {
    expect(discountAmountForGoods(100_000_000, 300)).toBe(3_000_000);
    expect(discountAmountForGoods(3_333, 300)).toBe(99);
    expect(discountAmountForGoods(19_999, 500)).toBe(999);
    expect(discountAmountForGoods(1, 500)).toBe(0);
    expect(discountAmountForGoods(0, 500)).toBe(0);
  });

  it("tính VAT 8% sau giảm giá và giữ nguyên phụ phí công cụ", () => {
    expect(discountedOrderTotal(100_000_000, 0, 3_000_000)).toBe(104_760_000);
    expect(discountedOrderTotal(1_000_000, 5_000_000, 50_000)).toBe(6_426_000);
    expect(discountedOrderTotal(1_000_000, 0, 0)).toBe(1_080_000);
  });

  it("đưa điểm cơ bản vào tổng quyết toán", () => {
    const lines = [{ quantity: 20, unitPrice: 1_000_000 }];
    expect(settlementTotal(lines, 0)).toBe(21_600_000);
    expect(settlementTotal(lines, 0, 500)).toBe(20_520_000);
    expect(settlementTotal(lines, 5_000_000, 500)).toBe(25_920_000);
  });
});
