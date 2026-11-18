import { describe, expect, it } from "vitest";

import { commandFromDraft, routeAfter, type ComposeContext, type MoneyCommand } from "./commands.ts";
import type { MoneyRoute } from "./lens.ts";

const ctx: ComposeContext = {
  parties: [
    { id: "c1", code: "DT-1", name: "An", stands: ["customer"] },
    { id: "s1", code: "DT-2", name: "NCC", stands: ["supplier"] },
  ],
  people: [{ id: "e1", name: "Lan" }],
  orders: [{ id: "o1", code: "DH-1", partnerId: "c1", receivable: 50 }],
  receipts: [{ id: "v1", code: "PT-1", partnerId: "c1", unallocatedAmount: 40 }],
};

const fields = { account: "cash" as const, unit: "van_phat" as const, amount: "100", note: "" };

describe("commandFromDraft", () => {
  it("builds a receipt with no category and refuses an allocation past the amount", () => {
    const ok = commandFromDraft(
      { document: "receive", fields: { ...fields, amount: "80" }, partnerId: "c1", allocations: [] },
      ctx,
    );
    expect(ok).toEqual({
      ok: true,
      command: {
        kind: "create-receipt",
        partnerId: "c1",
        account: "cash",
        unit: "van_phat",
        amount: 80,
        note: null,
        allocations: [],
      },
    });
    expect(ok.ok && ok.command).not.toHaveProperty("category");
    const over = commandFromDraft(
      {
        document: "receive",
        fields,
        partnerId: "c1",
        allocations: [{ orderId: "o1", amount: "150" }],
      },
      ctx,
    );
    expect(over).toEqual({ ok: false });
  });

  it("refuses a refund past the receipt and a transfer between one account", () => {
    expect(
      commandFromDraft(
        { document: "refund", fields, partnerId: "c1", voucherId: "missing" },
        ctx,
      ),
    ).toEqual({ ok: false });
    expect(
      commandFromDraft(
        {
          document: "transfer",
          fromAccount: "cash",
          toAccount: "cash",
          unit: "van_phat",
          amount: "10",
          note: "",
        },
        ctx,
      ),
    ).toEqual({ ok: false });
  });
});

describe("routeAfter", () => {
  const receive: MoneyRoute = {
    surface: "ledger",
    kind: "receive",
    state: "draft",
    focus: { mode: "shut" },
  };

  it("sends a partner only on a category whose partner is optional", () => {
    const pay = (category: "tax_payment" | "staff_advance" | "raw_material_purchase") =>
      commandFromDraft({ document: "pay", category, fields, partnerId: "s1" }, ctx);
    expect(pay("tax_payment")).toEqual({ ok: false });
    expect(pay("staff_advance")).toEqual({ ok: false });
    expect(pay("raw_material_purchase")).toMatchObject({
      ok: true,
      command: { kind: "create-payment", category: "raw_material_purchase", partnerId: "s1" },
    });
    expect(
      commandFromDraft({ document: "pay", category: "tax_payment", fields, partnerId: null }, ctx),
    ).toMatchObject({ ok: true, command: { category: "tax_payment", partnerId: null, employeeId: null } });
  });

  it("opens the new voucher on its ledger with the state filter cleared", () => {
    const command: MoneyCommand = {
      kind: "create-receipt",
      partnerId: "c1",
      account: "cash",
      unit: "van_phat",
      amount: 80,
      note: null,
      allocations: [],
    };
    expect(
      routeAfter(receive, command, { document: "voucher", id: "v9", code: "PT-9", kind: "receive", state: "posted" }),
    ).toEqual({
      surface: "ledger",
      kind: "receive",
      state: "all",
      focus: { mode: "view", voucherId: "v9" },
    });
  });

  it("keeps the current filter when posting and shows a transfer code without a new row", () => {
    expect(
      routeAfter(receive, { kind: "post", voucherId: "v9" }, {
        document: "voucher",
        id: "v9",
        code: "PT-9",
        kind: "receive",
        state: "posted",
      }),
    ).toEqual({ ...receive, focus: { mode: "view", voucherId: "v9" } });
    expect(
      routeAfter(
        { surface: "blowing", month: "2026-10", focus: { mode: "shut" } },
        {
          kind: "create-transfer",
          fromAccount: "cash",
          toAccount: "acb",
          unit: "van_phat",
          amount: 10,
          note: null,
        },
        { document: "transfer", code: "TR-1" },
      ),
    ).toEqual({
      surface: "ledger",
      kind: "pay",
      state: "all",
      focus: { mode: "moved", code: "TR-1" },
    });
  });
});
