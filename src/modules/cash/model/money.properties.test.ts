import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { accountBoard, type AccountBoard, type LedgerRow } from "./board.ts";
import { settlementEvent, settlementOf } from "./blowing-payout.ts";
import { filmSaleTotals } from "./film-sale.ts";
import type { TransferView } from "./transfer.ts";
import {
  ACCOUNTS,
  MoneyError,
  assertAllocationsWithinAmount,
  computeUnallocatedAmount,
  type FinancialAccount,
  type VoucherKind,
  type VoucherState,
} from "./voucher.ts";

function ledgerRow(input: {
  account: FinancialAccount;
  kind: VoucherKind;
  amount: number;
  state: VoucherState;
}): LedgerRow {
  return {
    id: "v1",
    code: "PT-2601-001",
    category: "customer_receipt",
    partnerId: null,
    partnerName: null,
    employeeId: null,
    employeeName: null,
    unit: "van_phat",
    allocatedAmount: 0,
    unallocatedAmount: 0,
    note: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    createdBy: "accountant",
    ...input,
  };
}

function transferView(input: {
  fromAccount: FinancialAccount;
  toAccount: FinancialAccount;
  amount: number;
  state: "posted" | "cancel";
}): TransferView {
  return {
    id: "t1",
    code: "TR-2601-001",
    unit: "van_phat",
    note: null,
    createdBy: "accountant",
    createdAt: "2026-01-01T00:00:00.000Z",
    ...input,
  };
}

function balanceOf(board: AccountBoard, account: FinancialAccount): number {
  const item = board.items.find((candidate) => candidate.account === account);
  if (!item) throw new Error(`account ${account} is missing from the board`);
  return item.balance;
}

const wholeDong = fc.integer({ min: 1, max: 1_000_000_000 });
const account = fc.constantFrom(...ACCOUNTS);
const voucherState = fc.constantFrom("draft", "posted", "cancel");
const voucherKind = fc.constantFrom("receive", "pay");

describe("money arithmetic properties", () => {
  it("never allocates more than the voucher and counts every allocation once", () => {
    fc.assert(
      fc.property(
        fc.array(wholeDong, { maxLength: 8 }),
        fc.integer({ min: -5, max: 5 }),
        (lines, delta) => {
          const total = lines.reduce((sum, line) => sum + line, 0);
          const voucherAmount = Math.max(1, total + delta);
          const allocations = lines.map((allocatedAmount) => ({ allocatedAmount }));

          if (total > voucherAmount) {
            expect(() => assertAllocationsWithinAmount(voucherAmount, allocations)).toThrow(MoneyError);
            return;
          }

          expect(assertAllocationsWithinAmount(voucherAmount, allocations)).toBe(total);
          const unallocated = computeUnallocatedAmount(voucherAmount, total, 0);
          expect(unallocated).toBe(voucherAmount - total);
          expect(unallocated).toBeGreaterThanOrEqual(0);
        },
      ),
    );
  });

  it("counts only posted vouchers and never loses money to a posted transfer", () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ account, kind: voucherKind, amount: wholeDong, state: voucherState })),
        fc.array(
          fc.record({
            fromAccount: account,
            toAccount: account,
            amount: wholeDong,
            state: fc.constantFrom("posted", "cancel"),
          }),
        ),
        (rows, transfers) => {
          const board = accountBoard(rows.map(ledgerRow), transfers.map(transferView));

          for (const item of board.items) {
            const receiptsIn = rows
              .filter((row) => row.state === "posted" && row.account === item.account && row.kind === "receive")
              .reduce((sum, row) => sum + row.amount, 0);
            const transfersIn = transfers
              .filter((transfer) => transfer.state === "posted" && transfer.toAccount === item.account)
              .reduce((sum, transfer) => sum + transfer.amount, 0);
            const paymentsOut = rows
              .filter((row) => row.state === "posted" && row.account === item.account && row.kind === "pay")
              .reduce((sum, row) => sum + row.amount, 0);
            const transfersOut = transfers
              .filter((transfer) => transfer.state === "posted" && transfer.fromAccount === item.account)
              .reduce((sum, transfer) => sum + transfer.amount, 0);

            expect(item.inTotal).toBe(receiptsIn + transfersIn);
            expect(item.outTotal).toBe(paymentsOut + transfersOut);
            expect(item.balance).toBe(receiptsIn + transfersIn - paymentsOut - transfersOut);
          }
          expect(board.items.reduce((sum, item) => sum + item.balance, 0)).toBe(board.total);
        },
      ),
    );
  });

  it("moves exactly the transfer amount between two accounts and leaves the total alone", () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ account, kind: voucherKind, amount: wholeDong, state: voucherState })),
        account,
        account,
        wholeDong,
        (rows, fromAccount, toAccount, moved) => {
          fc.pre(fromAccount !== toAccount);

          const before = accountBoard(rows.map(ledgerRow), []);
          const after = accountBoard(
            rows.map(ledgerRow),
            [transferView({ fromAccount, toAccount, amount: moved, state: "posted" })],
          );

          expect(after.total).toBe(before.total);
          expect(balanceOf(after, fromAccount)).toBe(balanceOf(before, fromAccount) - moved);
          expect(balanceOf(after, toAccount)).toBe(balanceOf(before, toAccount) + moved);
        },
      ),
    );
  });

  it("rounds a film sale to whole dong within one dong of the exact VAT total", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 1_000_000_000 }),
        fc.integer({ min: 1, max: 1_000_000 }),
        (quantityMicros, unitPrice) => {
          const { subtotal, vatAmount, total } = filmSaleTotals(quantityMicros, unitPrice);
          const exact = ((quantityMicros * unitPrice) / 1_000_000) * 1.08;

          expect(Number.isInteger(subtotal)).toBe(true);
          expect(Number.isInteger(vatAmount)).toBe(true);
          expect(Number.isInteger(total)).toBe(true);
          expect(total).toBe(subtotal + vatAmount);
          expect(Math.abs(total - exact)).toBeLessThanOrEqual(1);
        },
      ),
    );
  });

  it("asks to settle exactly the gap left, never more", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        fc.array(
          fc.record({
            owner: fc.constantFrom("van_phat", "tue_nhi"),
            kind: fc.constantFrom("receive", "pay"),
            amount: wholeDong,
          }),
          { maxLength: 10 },
        ),
        (share, rows) => {
          const settlement = settlementOf("van_phat", share, rows);
          expect(settlement.remaining).toBe(share - settlement.paid + settlement.contributed);

          const event = settlementEvent(settlement.remaining);
          if (settlement.remaining === 0) {
            expect(event).toBeNull();
            return;
          }

          expect(event).not.toBeNull();
          if (event === null) return;
          expect(event.cap).toBe(Math.abs(settlement.remaining));
          expect(event.kind).toBe(settlement.remaining > 0 ? "pay" : "receive");
        },
      ),
    );
  });
});
