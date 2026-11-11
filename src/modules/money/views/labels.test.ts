import { describe, expect, it } from "vitest";

import { CASH_ACCOUNT_ORDER } from "../../platform/model/cash-account.ts";
import { MONEY_ERROR_CODES } from "../model/voucher.ts";
import { ACCOUNT_CHOICES, categoryLabel, moneyErrorLabel } from "./labels.ts";

describe("money error labels", () => {
  it("translates every money code and the shared guard codes", () => {
    for (const code of [...MONEY_ERROR_CODES, "no_permission", "unauthorized"]) {
      const label = moneyErrorLabel(code);
      expect(label.trim()).not.toBe("");
      expect(label).not.toBe(code);
    }
  });

  it("returns a Vietnamese fallback for a code nobody translated", () => {
    expect(moneyErrorLabel("some_future_code")).not.toBe("some_future_code");
    expect(moneyErrorLabel("some_future_code")).toMatch(/lỗi/i);
  });
});

describe("money labels", () => {
  it("labels the ambiguous other category by voucher kind", () => {
    expect(categoryLabel("other", "receive")).toBe("Thu khác");
    expect(categoryLabel("other", "pay")).toBe("Chi khác");
    expect(categoryLabel("other")).toBe("Khác");
  });

  it("keeps the account choices in the shared display order", () => {
    expect([...ACCOUNT_CHOICES]).toEqual([...CASH_ACCOUNT_ORDER]);
    expect([...ACCOUNT_CHOICES]).toEqual(["sacom", "acb", "vietcom", "cash"]);
  });
});
