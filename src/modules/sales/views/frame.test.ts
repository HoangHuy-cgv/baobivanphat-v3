import { describe, expect, it } from "vitest";

import {
  canEditOrder,
  createFormFields,
  editFormFields,
  emptyDraft,
  listLines,
  orderDateLabel,
  orderMatches,
  placeOrder,
  type EditDraft,
} from "./frame.ts";

function ledger(ordered: number) {
  return { ordered, received: 0, produced: 0, delivered: 0, remaining: ordered };
}

describe("placeOrder", () => {
  it("keeps a draft and a sale on the open tab", () => {
    expect(placeOrder({ state: "draft", full: false, orderReceivable: 0 })).toEqual({
      tab: "open",
      face: "draft",
    });
    expect(placeOrder({ state: "sale", full: false, orderReceivable: 10_152_000 })).toEqual({
      tab: "open",
      face: "sale",
    });
  });

  it("lets cancel win, and sends a full order to done only when nothing is left to collect", () => {
    expect(placeOrder({ state: "cancel", full: true, orderReceivable: 0 })).toEqual({
      tab: "cancel",
      face: "cancel",
    });
    expect(placeOrder({ state: "draft", full: true, orderReceivable: 0 })).toEqual({
      tab: "done",
      face: "done",
    });
    expect(placeOrder({ state: "sale", full: true, orderReceivable: 1 })).toEqual({
      tab: "open",
      face: "delivered",
    });
  });
});

describe("listLines", () => {
  it("keeps one line as one name and one quantity with its unit", () => {
    expect(
      listLines([{ productName: "Túi NGCS", productGroup: "tui_ngcs", ledger: ledger(1000) }]),
    ).toEqual([{ name: "Túi NGCS", quantityLabel: "1.000 túi" }]);
  });

  it("keeps two lines in order and does not add their quantities", () => {
    expect(
      listLines([
        { productName: "Túi", productGroup: "tui_ngcs", ledger: ledger(1000) },
        { productName: "Màng", productGroup: "single_film_pouch", ledger: ledger(2) },
      ]),
    ).toEqual([
      { name: "Túi", quantityLabel: "1.000 túi" },
      { name: "Màng", quantityLabel: "2 kg" },
    ]);
  });
});

describe("orderMatches", () => {
  const order = {
    customer: { id: "c", code: "KH", name: "An Nhien" },
    brand: "Nhan Xanh",
    code: "DH-2026-014",
  };

  it("matches the brand and the code, and misses a product name", () => {
    expect(orderMatches(order, "Nhan Xanh")).toBe(true);
    expect(orderMatches(order, "DH-2026-014")).toBe(true);
    expect(orderMatches(order, "Túi NGCS")).toBe(false);
  });
});

describe("createFormFields", () => {
  it("drops the note and keeps an empty unit price", () => {
    const fields = createFormFields({
      ...emptyDraft(),
      customerId: "c1",
      brand: "An Nhien",
      note: "ghi chu noi bo",
      lines: [
        {
          productId: "p1",
          name: "Túi NGCS",
          productGroup: "tui_ngcs",
          quantity: "1000",
          unitPrice: "",
        },
      ],
    });
    expect(fields).toEqual({
      customerId: "c1",
      brand: "An Nhien",
      orderType: "",
      lines: JSON.stringify([{ productId: "p1", quantity: "1000", unitPrice: "" }]),
    });
    expect(fields).not.toHaveProperty("note");
  });
});

describe("canEditOrder", () => {
  it("opens edit for a draft the role may edit, and for a clean sale the role may change", () => {
    expect(canEditOrder({ state: "draft", purchaseNoted: false }, ["create_or_edit_draft"])).toBe(true);
    expect(canEditOrder({ state: "draft", purchaseNoted: false }, [])).toBe(false);
    expect(canEditOrder({ state: "sale", purchaseNoted: false }, ["update_items_on_confirmed_order"])).toBe(true);
    expect(canEditOrder({ state: "sale", purchaseNoted: true }, ["update_items_on_confirmed_order"])).toBe(false);
    expect(
      canEditOrder({ state: "cancel", purchaseNoted: false }, [
        "create_or_edit_draft",
        "update_items_on_confirmed_order",
      ]),
    ).toBe(false);
  });
});

describe("editFormFields", () => {
  it("keeps the line id, route, and delivery date on the patch", () => {
    const draft: EditDraft = {
      customerId: "c1",
      brand: "An Nhien",
      reason: "khach doi",
      group: null,
      pickerProductId: "",
      lockCustomer: true,
      needsReason: true,
      designFileKey: null,
      lines: [
        {
          id: "line-1",
          productId: "p1",
          name: "Túi NGCS",
          productGroup: "tui_ngcs",
          quantity: "1000",
          unitPrice: "9400",
          route: null,
          deliveryDate: "2026-11-20",
        },
      ],
    };
    expect(editFormFields(draft)).toEqual({
      customerId: "c1",
      brand: "An Nhien",
      reason: "khach doi",
      lines: JSON.stringify([
        {
          id: "line-1",
          productId: "p1",
          quantity: "1000",
          unitPrice: "9400",
          route: null,
          deliveryDate: "2026-11-20",
        },
      ]),
    });
  });
});

describe("orderDateLabel", () => {
  it("formats the Ho Chi Minh calendar date", () => {
    expect(orderDateLabel("2026-11-10T17:30:00.000Z")).toBe("11/11/2026");
  });
});
