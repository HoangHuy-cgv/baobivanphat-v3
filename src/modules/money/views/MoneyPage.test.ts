import { describe, expect, it } from "vitest";

import type { LedgerRow, MoneyBoard } from "../../cash/public.ts";
import { moneyKpiDisplayValues } from "./MoneyPage.tsx";

function voucher(overrides: Partial<LedgerRow>): LedgerRow {
  return {
    id: "v1",
    code: "PT-1",
    kind: "receive",
    category: "customer_receipt",
    partnerId: null,
    partnerName: null,
    employeeId: null,
    employeeName: null,
    account: "sacom",
    unit: "van_phat",
    amount: 0,
    allocatedAmount: 0,
    unallocatedAmount: 0,
    state: "posted",
    note: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    createdBy: "director",
    ...overrides,
  };
}

function board(overrides: Partial<MoneyBoard> = {}): MoneyBoard {
  return {
    receivables: { total: 0, partners: [] },
    payables: { total: 0, partners: [] },
    blowingReceivables: { total: 0, partners: [] },
    blowingPayables: { total: 0, partners: [] },
    blowingInternalDebts: { total: 0, sellers: [] },
    accounts: { total: 0, items: [] },
    vouchers: [],
    blowing: { fund: 0, months: [], rows: [], sales: [] },
    ...overrides,
  };
}

describe("money KPI display values", () => {
  it("separates Sổ quỹ thu-chi flow from the Tài khoản balance", () => {
    const values = moneyKpiDisplayValues(
      board({
        vouchers: [
          voucher({ id: "r1", kind: "receive", amount: 3_000_000 }),
          voucher({
            id: "p1",
            code: "PC-1",
            kind: "pay",
            category: "operations",
            amount: 250_000,
          }),
        ],
        accounts: { total: 4_750_000, items: [] },
      }),
    );
    expect(values.cashbook).toBe("2.750.000 đ");
    expect(values.accounts).toBe("4.750.000 đ");
  });

  it("counts only posted vouchers in the cashbook flow", () => {
    const values = moneyKpiDisplayValues(
      board({
        vouchers: [
          voucher({ id: "r1", kind: "receive", amount: 1_000_000 }),
          voucher({
            id: "d1",
            kind: "receive",
            amount: 900_000,
            state: "draft",
          }),
          voucher({
            id: "u1",
            code: "PC-1",
            kind: "pay",
            category: "operations",
            amount: 400_000,
            state: "unapproved",
          }),
          voucher({
            id: "c1",
            kind: "receive",
            amount: 700_000,
            state: "cancel",
          }),
        ],
      }),
    );
    expect(values.cashbook).toBe("1.000.000 đ");
  });

  it("shows Còn phải trả as 0 đ when empty, never an em dash", () => {
    const values = moneyKpiDisplayValues(board());
    expect(values.payable).toBe("0 đ");
    expect(values.payable).not.toBe("—");
    expect(values.cashbook).toBe("0 đ");
    expect(values.accounts).toBe("0 đ");
  });

  it("keeps receivable and payable totals as formatted đồng", () => {
    const values = moneyKpiDisplayValues(
      board({
        receivables: { total: 1_500_000, partners: [] },
        payables: { total: 600_000, partners: [] },
      }),
    );
    expect(values.receivable).toBe("1.500.000 đ");
    expect(values.payable).toBe("600.000 đ");
  });
});
