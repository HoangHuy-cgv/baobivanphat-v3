import { describe, expect, it } from "vitest";

import {
  ACCOUNTS,
  MONEY_ERROR_CODES,
  type LedgerRow,
} from "../../cash/public.ts";
import {
  ACCOUNT_CHOICES,
  categoryLabel,
  categoryWithAccount,
  ledgerGrid,
  ledgerSubject,
  moneyErrorLabel,
} from "./labels.ts";

describe("money error labels", () => {
  it("translates every money code and the shared guard codes", () => {
    for (const code of [
      ...MONEY_ERROR_CODES,
      "no_permission",
      "unauthorized",
    ]) {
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
    expect(categoryWithAccount("customer_receipt", "receive")).toBe(
      "131 · Thu khách",
    );
    expect(categoryWithAccount("supplier_payment", "pay")).toBe(
      "331 · Trả tiền NCC",
    );
    expect(categoryWithAccount("other", "receive")).toBe("711 · Thu khác");
    expect(categoryWithAccount("other", "pay")).toBe("811 · Chi khác");
  });

  it("keeps the account choices in the shared display order", () => {
    expect([...ACCOUNT_CHOICES]).toEqual([...ACCOUNTS]);
    expect([...ACCOUNT_CHOICES]).toEqual(["sacom", "acb", "vietcom", "cash"]);
  });

  it("resolves ledgerSubject prioritizing employeeName, partnerName, then note", () => {
    const base: LedgerRow = {
      id: "v1",
      code: "PT-1",
      kind: "receive",
      category: "advance_return",
      state: "posted",
      unit: "van_phat",
      account: "cash",
      amount: 100,
      allocatedAmount: 0,
      unallocatedAmount: 0,
      partnerId: null,
      partnerName: null,
      employeeId: "e1",
      employeeName: "Lan",
      note: "Hoàn ứng công tác",
      createdBy: "e1",
      createdAt: "2026-11-18T00:00:00Z",
    };
    expect(ledgerSubject(base)).toBe("Lan");
    expect(
      ledgerSubject({ ...base, employeeName: null, partnerName: "An Nhiên" }),
    ).toBe("An Nhiên");
    expect(
      ledgerSubject({ ...base, employeeName: null, partnerName: null }),
    ).toBe("Hoàn ứng công tác");
  });

  it("includes unallocated_amount in ledgerGrid only for customer_receipt", () => {
    const base: LedgerRow = {
      id: "v1",
      code: "PT-1",
      kind: "receive",
      category: "customer_receipt",
      state: "posted",
      unit: "van_phat",
      account: "cash",
      amount: 500_000,
      allocatedAmount: 0,
      unallocatedAmount: 500_000,
      partnerId: "p1",
      partnerName: "An Nhiên",
      employeeId: null,
      employeeName: null,
      note: null,
      createdBy: "e1",
      createdAt: "2026-11-18T00:00:00Z",
    };
    expect(ledgerGrid(base)).toContainEqual({
      label: "Còn chưa phân bổ",
      value: "500.000 đ",
    });
    expect(
      ledgerGrid({ ...base, category: "supplier_refund" }).map(
        (field) => field.label,
      ),
    ).not.toContain("Còn chưa phân bổ");
    expect(
      ledgerGrid({ ...base, kind: "pay", category: "supplier_payment" }).map(
        (field) => field.label,
      ),
    ).not.toContain("Còn chưa phân bổ");
  });
});
