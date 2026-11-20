import { describe, expect, it } from "vitest";

import { loyaltyDiscountBps, loyaltyTierForRevenue } from "./partner.ts";

describe("Bậc khách quen theo doanh thu 12 tháng", () => {
  it("xếp bậc Bạc, Vàng, Kim cương đúng hai mốc 100 và 500 triệu", () => {
    expect(loyaltyTierForRevenue(0)).toBe("silver");
    expect(loyaltyTierForRevenue(99_999_999)).toBe("silver");
    expect(loyaltyTierForRevenue(100_000_000)).toBe("gold");
    expect(loyaltyTierForRevenue(300_000_000)).toBe("gold");
    expect(loyaltyTierForRevenue(500_000_000)).toBe("gold");
    expect(loyaltyTierForRevenue(500_000_001)).toBe("diamond");
    expect(loyaltyTierForRevenue(9_000_000_000)).toBe("diamond");
  });

  it("quy bậc ra điểm cơ bản 0 / 300 / 500", () => {
    expect(loyaltyDiscountBps("silver")).toBe(0);
    expect(loyaltyDiscountBps("gold")).toBe(300);
    expect(loyaltyDiscountBps("diamond")).toBe(500);
  });
});
