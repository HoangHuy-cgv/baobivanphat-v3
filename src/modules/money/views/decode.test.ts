import { describe, expect, it } from "vitest";

import { DecodeError } from "../../platform/public.ts";
import { decodeBoard, decodePartyList } from "./decode.ts";

const board = {
  receivables: { total: 10, partners: [] },
  payables: { total: 0, partners: [] },
  accounts: { total: 0, items: [{ account: "cash", inTotal: 5, outTotal: 7, balance: -2 }] },
  vouchers: [],
  blowing: { fund: 1, months: [], rows: [] },
  transfers: [{ id: "tr-1", code: "TR-1" }],
};

describe("decodeBoard", () => {
  it("drops transfers and keeps exactly the five board keys", () => {
    const decoded = decodeBoard(board);
    expect(Object.keys(decoded)).toEqual(["receivables", "payables", "accounts", "vouchers", "blowing"]);
    expect(decoded.accounts.items[0]?.balance).toBe(-2);
    expect(decoded.blowing.fund).toBe(1);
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
