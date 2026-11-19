import { describe, expect, it } from "vitest";
import { formatSmartDate } from "./date.ts";

describe("formatSmartDate", () => {
  const now = new Date("2026-11-19T00:00:00.000Z");

  it("renders a current-year date as dd/MM", () => {
    expect(formatSmartDate("2026-11-18T00:00:00.000Z", now)).toBe("18/11");
  });

  it("renders a previous-year date as dd/MM/yyyy", () => {
    expect(formatSmartDate("2025-11-18T00:00:00.000Z", now)).toBe("18/11/2025");
  });

  it("uses the ICT calendar year at the New Year boundary, not UTC", () => {
    const newYearIct = new Date("2025-12-31T17:00:00.000Z");
    expect(formatSmartDate("2025-12-31T16:59:59.000Z", newYearIct)).toBe("31/12/2025");
    expect(formatSmartDate("2025-12-31T17:00:00.000Z", newYearIct)).toBe("01/01");

    const eveIct = new Date("2025-12-31T16:30:00.000Z");
    expect(formatSmartDate("2025-12-31T17:00:00.000Z", eveIct)).toBe("01/01/2026");
  });

  it("returns the original string when the instant is invalid", () => {
    expect(formatSmartDate("not-a-date", now)).toBe("not-a-date");
  });
});
