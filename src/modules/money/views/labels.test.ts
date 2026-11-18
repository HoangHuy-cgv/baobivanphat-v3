import { describe, expect, it } from "vitest";

import { ACCOUNTS, MONEY_ERROR_CODES } from "../../cash/public.ts";
import { ACCOUNT_CHOICES, categoryLabel, categoryWithAccount, moneyErrorLabel } from "./labels.ts";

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
    expect(categoryWithAccount("customer_receipt", "receive")).toBe("131 · Thu khách");
    expect(categoryWithAccount("supplier_payment", "pay")).toBe("331 · Trả tiền NCC");
    expect(categoryWithAccount("other", "receive")).toBe("711 · Thu khác");
    expect(categoryWithAccount("other", "pay")).toBe("811 · Chi khác");
  });

  it("keeps the account choices in the shared display order", () => {
    expect([...ACCOUNT_CHOICES]).toEqual([...ACCOUNTS]);
    expect([...ACCOUNT_CHOICES]).toEqual(["sacom", "acb", "vietcom", "cash"]);
  });
});
