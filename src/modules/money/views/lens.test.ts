import { describe, expect, it } from "vitest";

import type { MoneyBoard } from "../../cash/public.ts";
import type { MoneyDesk } from "./decode.ts";
import { assemble, decodeLens, href, resolve, type MoneyRoute } from "./lens.ts";
import { LEDGER_FILTERS } from "./labels.ts";

const NOW = new Date("2026-10-15T06:00:00Z");

function roundTrip(route: MoneyRoute): string {
  const value = href(route);
  const query = value.includes("?") ? value.slice(value.indexOf("?") + 1) : "";
  return href(decodeLens(new URLSearchParams(query)));
}

const shared = {
  id: "same",
  code: "PT-1",
  kind: "receive" as const,
  category: "customer_receipt" as const,
  account: "cash" as const,
  amount: 20,
  note: "note",
  createdAt: "2026-10-01T00:00:00.000Z",
};

const board: MoneyBoard = {
  receivables: {
    total: 900,
    partners: [
      {
        partnerId: "p1",
        code: "DT-1",
        name: "An",
        role: "both",
        paymentMode: "postpaid",
        totalBilled: 900,
        totalPaid: 0,
        receivable: 900,
        orders: [],
      },
    ],
  },
  payables: { total: 0, partners: [] },
  accounts: { total: 0, items: [] },
  vouchers: [
    {
      ...shared,
      partnerId: "p1",
      partnerName: "An",
      employeeId: null,
      employeeName: null,
      unit: "van_phat",
      allocatedAmount: 0,
      unallocatedAmount: 20,
      state: "posted",
      createdBy: "e1",
    },
  ],
  blowing: {
    fund: 5,
    months: [{ month: "2026-10", revenue: 20, expense: 0, result: 20 }],
    rows: [
      {
        ...shared,
        unit: "blowing_machine",
        state: "posted",
        settlement: false,
        month: "2026-10",
      },
    ],
  },
};

const desk: MoneyDesk = {
  screen: "open",
  role: "accountant",
  board,
  parties: [],
  people: [],
};

describe("decodeLens", () => {
  it("opens Phải thu with an empty query and Phiếu thu when only a known status is set", () => {
    expect(decodeLens(new URLSearchParams())).toEqual({ surface: "receivable" });
    expect(decodeLens(new URLSearchParams("status=draft"))).toEqual({
      surface: "ledger",
      kind: "receive",
      state: "draft",
      focus: { mode: "shut" },
    });
    expect(decodeLens(new URLSearchParams("status=nope"))).toEqual({ surface: "receivable" });
    expect(decodeLens(new URLSearchParams("tab=payable"))).toEqual({ surface: "receivable" });
  });

  it("offers Chờ duyệt as a fourth status the ledger accepts", () => {
    expect(decodeLens(new URLSearchParams("status=unapproved"))).toEqual({
      surface: "ledger",
      kind: "receive",
      state: "unapproved",
      focus: { mode: "shut" },
    });
    expect(LEDGER_FILTERS.map((filter) => filter.id)).toEqual([
      "all",
      "draft",
      "unapproved",
      "posted",
      "cancel",
    ]);
    expect(LEDGER_FILTERS.find((filter) => filter.id === "unapproved")?.label).toBe("Chờ duyệt");
  });

  it("lets moved win over compose, and ignores compose on Máy thổi", () => {
    expect(decodeLens(new URLSearchParams("tab=receive&moved=TR-1&compose=refund&open=x"))).toEqual({
      surface: "ledger",
      kind: "receive",
      state: "all",
      focus: { mode: "moved", code: "TR-1" },
    });
    expect(decodeLens(new URLSearchParams("tab=blowing&month=2026-10&compose=refund&status=draft&open=same"))).toEqual({
      surface: "blowing",
      month: "2026-10",
      focus: { mode: "view", voucherId: "same" },
    });
  });

  it("round-trips every route href itself writes", () => {
    const routes: MoneyRoute[] = [
      { surface: "receivable" },
      {
        surface: "ledger",
        kind: "receive",
        state: "draft",
        focus: { mode: "compose", document: "receive" },
      },
      {
        surface: "ledger",
        kind: "pay",
        state: "all",
        focus: { mode: "moved", code: "TR-2601-01" },
      },
      {
        surface: "blowing",
        month: "2026-10",
        focus: { mode: "view", voucherId: "same" },
      },
      { surface: "blowing", month: null, focus: { mode: "shut" } },
    ];
    for (const route of routes) expect(roundTrip(route)).toBe(href(route));
  });
});

describe("resolve", () => {
  it("returns refused without reading the lens", () => {
    expect(
      resolve({ screen: "refused" }, { surface: "receivable", query: "x", openPartnerId: "p" }, NOW),
    ).toEqual({ surface: "refused" });
  });

  it("keeps the headline total when the query matches nobody", () => {
    const resolved = resolve(
      desk,
      assemble({ surface: "receivable" }, { query: "missing", openPartnerId: null }),
      NOW,
    );
    expect(resolved).toMatchObject({ surface: "receivable", total: 900, lines: [] });
  });

  it("reads a ledger view from vouchers and a blowing view from blowing rows", () => {
    const ledger = resolve(
      desk,
      {
        surface: "ledger",
        kind: "receive",
        query: "",
        state: "all",
        focus: { mode: "view", voucherId: "same" },
      },
      NOW,
    );
    const blowing = resolve(
      desk,
      { surface: "blowing", month: "2026-10", focus: { mode: "view", voucherId: "same" } },
      NOW,
    );
    expect(ledger).toMatchObject({ surface: "ledger" });
    expect(blowing).toMatchObject({ surface: "blowing" });
    if (ledger.surface !== "ledger" || ledger.focus.mode !== "view") throw new Error("ledger focus");
    if (blowing.surface !== "blowing" || blowing.focus.mode !== "view") throw new Error("blowing focus");
    expect(ledger.focus.grid.map((field) => field.label)).toContain("Còn chưa phân bổ");
    expect(blowing.focus.grid.map((field) => field.label)).not.toContain("Còn chưa phân bổ");
    expect(blowing.focus.row.state).toBe("posted");
  });

  it("marks a missing id instead of joining the other slice", () => {
    const blowingOnly: MoneyDesk = {
      ...desk,
      board: {
        ...board,
        blowing: {
          ...board.blowing,
          rows: board.blowing.rows.map((row) => ({ ...row, id: "blow-only" })),
        },
      },
    };
    const resolved = resolve(
      blowingOnly,
      {
        surface: "ledger",
        kind: "receive",
        query: "",
        state: "all",
        focus: { mode: "view", voucherId: "blow-only" },
      },
      NOW,
    );
    expect(resolved).toMatchObject({ surface: "ledger", focus: { mode: "missing" } });
  });
});
