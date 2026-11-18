import { describe, expect, it } from "vitest";

import { DecodeError } from "../../platform/public.ts";
import { decodeBoard, decodePartyList } from "./decode.ts";

const sampleTransfer = {
  id: "tr-1",
  code: "TR-1",
  fromAccount: "sacom" as const,
  toAccount: "cash" as const,
  unit: "van_phat" as const,
  amount: 100,
  note: null,
  state: "posted" as const,
  createdBy: "e-1",
  createdAt: "2026-11-01T00:00:00.000Z",
};

const board = {
  receivables: { total: 10, partners: [] },
  payables: { total: 0, partners: [] },
  accounts: { total: 0, items: [{ account: "cash" as const, inTotal: 5, outTotal: 7, balance: -2 }] },
  vouchers: [],
  blowing: { fund: 1, months: [], rows: [] },
  transfers: [sampleTransfer],
};

describe("decodeBoard", () => {
  it("decodes transfers when present and keeps board keys", () => {
    const decoded = decodeBoard(board);
    expect(decoded.transfers).toEqual([sampleTransfer]);
    expect(decoded.accounts.items[0]?.balance).toBe(-2);
    expect(decoded.blowing.fund).toBe(1);
  });

  it("defaults transfers to empty array when omitted", () => {
    const { transfers: _omitted, ...rest } = board;
    const decoded = decodeBoard(rest);
    expect(decoded.transfers).toEqual([]);
  });

  it("refuses a blowing row whose state is not posted", () => {
    expect(() =>
      decodeBoard({
        ...board,
        blowing: {
          fund: 0,
          months: [],
          rows: [
            {
              id: "b",
              code: "PT-1",
              kind: "receive",
              category: "customer_receipt",
              account: "cash",
              unit: "blowing_machine",
              amount: 1,
              note: null,
              state: "draft",
              settlement: false,
              createdAt: "2026-10-01T00:00:00.000Z",
              month: "2026-10",
            },
          ],
        },
      }),
    ).toThrow(DecodeError);
  });
});

describe("decodePartyList", () => {
  it("reads customer and supplier stands off the catalog payload", () => {
    const parties = decodePartyList({
      partners: [
        {
          id: "p",
          code: "DT-1",
          name: "An",
          customer: { paymentMode: "prepaid", salespersonId: null },
          supplier: { paymentMode: "postpaid", kind: "material" },
        },
      ],
      salespeople: [],
    });
    expect(parties).toEqual([{ id: "p", code: "DT-1", name: "An", stands: ["customer", "supplier"] }]);
  });
});
