import { describe, expect, it } from "vitest";

import {
  confirmGate,
  isCompleted,
  isLineFull,
  isSingleRoute,
  lineLedger,
  needsBrand,
  newestFirst,
  orderPrintType,
  orderTotal,
  parseOrderType,
  parseQuantity,
  parseRoute,
  parseUnitPrice,
  requiredDeposit,
  resolveRoute,
  SalesError,
  settlementTotal,
  withVat,
  type ConfirmContext,
  type OrderType,
} from "./order.ts";

function failOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    if (error instanceof SalesError) return error.code;
    throw error;
  }
  throw new Error("the call did not refuse");
}

describe("sales money", () => {
  it("totals the example order at 226 800 000", () => {
    expect(orderTotal(200_000_000, 10_000_000)).toBe(226_800_000);
  });

  it("settles the example lock at 228 960 000", () => {
    expect(settlementTotal([{ quantity: 40_400, unitPrice: 5_000 }], 10_000_000)).toBe(228_960_000);
  });

  it("measures the deposit per money.md section 1.3", () => {
    expect(requiredDeposit("rotogravure", 200_000_000, 10_000_000)).toBe(118_800_000);
    expect(requiredDeposit("offset", 200_000_000, 10_000_000)).toBe(113_400_000);
    expect(requiredDeposit("silk_screen", 200_000_000, 10_000_000)).toBe(108_000_000);
    expect(requiredDeposit("no_print", 200_000_000, 10_000_000)).toBe(108_000_000);
    expect(requiredDeposit(null, 200_000_000, 10_000_000)).toBeNull();
  });

  it("rounds VAT to the nearest dong", () => {
    expect(withVat(1)).toBe(1);
    expect(withVat(10)).toBe(11);
  });

  it("rounds required deposit to whole dong for odd VAT totals", () => {
    // withVat(105) = Math.round(105 * 1.08) = 113. 113 / 2 = 56.5 -> rounded to 57
    expect(requiredDeposit("silk_screen", 105, 0)).toBe(57);
    expect(requiredDeposit("offset", 105, 0)).toBe(57);
    expect(requiredDeposit("rotogravure", 105, 0)).toBe(57);
  });
});

describe("sales routes and brands", () => {
  it("resolves a pouch line to its route and other groups to their branch", () => {
    expect(resolveRoute({ productGroup: "laminated_pouch", printType: "rotogravure", route: "in_house" })).toBe(
      "in_house",
    );
    expect(resolveRoute({ productGroup: "tui_ngcs", printType: "silk_screen", route: null })).toBe("tui_ngcs");
  });

  it("refuses lines of different resolved routes on one order", () => {
    const first = { productGroup: "tui_ngcs", printType: "silk_screen", route: null } as const;
    expect(isSingleRoute([first, first])).toBe(true);
    expect(
      isSingleRoute([
        first,
        { productGroup: "single_film_pouch", printType: "silk_screen", route: null },
      ]),
    ).toBe(false);
  });

  it("needs a brand for stock goods sold in bulk only", () => {
    expect(needsBrand([{ productGroup: "tui_ngcs", printType: "silk_screen", route: null }])).toBe(true);
    expect(
      needsBrand([{ productGroup: "single_film_pouch", printType: "silk_screen", route: null }]),
    ).toBe(true);
    expect(
      needsBrand([{ productGroup: "laminated_pouch", printType: "rotogravure", route: "in_house" }]),
    ).toBe(false);
  });

  it("reads one print type, none when mixed", () => {
    expect(orderPrintType([{ productGroup: "tui_ngcs", printType: "silk_screen", route: null }])).toBe(
      "silk_screen",
    );
    expect(
      orderPrintType([
        { productGroup: "tui_ngcs", printType: "silk_screen", route: null },
        { productGroup: "laminated_pouch", printType: "rotogravure", route: "in_house" },
      ]),
    ).toBeNull();
  });
});

describe("line ledger", () => {
  it("sums two receipts and two deliveries, none typed by hand, and uses produced as target", () => {
    const ledger = lineLedger(
      40_000,
      { received: [20_000, 20_000], produced: [40_400], delivered: [25_000, 15_400] },
    );
    expect(ledger).toEqual({
      ordered: 40_000,
      received: 40_000,
      produced: 40_400,
      delivered: 40_400,
      remaining: 0,
    });
  });

  it("measures remaining against produced output once reported", () => {
    const ledger = lineLedger(40_000, { received: [], produced: [40_400], delivered: [25_000] });
    expect(ledger.remaining).toBe(15_400);
    expect(isLineFull(ledger)).toBe(false);
    expect(isLineFull({ ...ledger, delivered: 40_400 })).toBe(true);
  });

  it("clamps remaining to zero on over-delivery", () => {
    const ledger = lineLedger(40_000, { received: [], produced: [40_400], delivered: [42_000] });
    expect(ledger.remaining).toBe(0);
    expect(isLineFull(ledger)).toBe(true);
  });

  it("shows a white order at zero from empty children", () => {
    const ledger = lineLedger(5_000, { received: [], produced: [], delivered: [] });
    expect(ledger).toEqual({
      ordered: 5_000,
      received: 0,
      produced: 0,
      delivered: 0,
      remaining: 5_000,
    });
  });

  it("completes only when full and nothing is left to collect", () => {
    expect(isCompleted(true, 0)).toBe(true);
    expect(isCompleted(true, 1)).toBe(false);
    expect(isCompleted(false, 0)).toBe(false);
  });
});

describe("confirm gate", () => {
  const ready = { hasBom: true, active: true, hasTag: false };
  const clean = {
    productGroup: "tui_ngcs",
    printType: "silk_screen",
    route: null,
    quantity: 1_000,
    unitPrice: 9_400,
    productId: "product-1",
  } as const;
  const context: ConfirmContext = {
    brand: "An Nhiên",
    designFileKey: "design/tui-ngcs.png",
    orderType: null,
    lockFileKey: null,
    products: new Map([["product-1", ready]]),
  };

  it("confirms a clean order", () => {
    expect(confirmGate([clean], context)).toBeNull();
  });

  it("skips the BOM when the line has no workshop step", () => {
    const film = {
      productGroup: "single_film_pouch" as const,
      printType: "no_print" as const,
      route: null,
      quantity: 100,
      unitPrice: 1_000,
      productId: "product-1",
    };
    const trading = {
      productGroup: "laminated_pouch" as const,
      printType: "no_print" as const,
      route: "trading" as const,
      quantity: 100,
      unitPrice: 1_000,
      productId: "product-1",
    };
    const bare = { ...context, brand: "An Nhiên", designFileKey: null, products: new Map([["product-1", { hasBom: false, active: true, hasTag: false }]]) };
    expect(confirmGate([film], bare)).toBeNull();
    expect(confirmGate([trading], bare)).toBeNull();
    expect(confirmGate([trading], { ...bare, products: new Map([["product-1", { hasBom: false, active: true, hasTag: true }]]) })).toBe(
      "product_not_saleable",
    );
  });

  it("refuses in gate order", () => {
    expect(confirmGate([{ ...clean, unitPrice: null }], context)).toBe("line_missing_price");
    expect(confirmGate([{ ...clean, unitPrice: 0 }], context)).toBe("line_missing_price");
    expect(
      confirmGate([clean], { ...context, products: new Map([["product-1", { hasBom: false, active: true, hasTag: false }]]) }),
    ).toBe("product_not_saleable");
    expect(
      confirmGate([clean], { ...context, products: new Map([["product-1", { hasBom: true, active: false, hasTag: false }]]) }),
    ).toBe("product_not_saleable");
    expect(confirmGate([clean], { ...context, brand: "  " })).toBe("missing_brand");
    expect(
      confirmGate(
        [clean, { ...clean, productGroup: "single_film_pouch", productId: "product-2" }],
        {
          ...context,
          products: new Map([
            ["product-1", ready],
            ["product-2", ready],
          ]),
        },
      ),
    ).toBe("mixed_route");
    expect(
      confirmGate(
        [{ ...clean, productGroup: "laminated_pouch", printType: "rotogravure", route: null }],
        context,
      ),
    ).toBe("missing_route");
    expect(confirmGate([clean], { ...context, designFileKey: null })).toBe("missing_design_file");
  });

  it("locks a reprint to the most recent completed order file", () => {
    const reprint: OrderType = "reprint";
    expect(confirmGate([clean], { ...context, orderType: reprint })).toBe("reprint_lock_unresolved");
    expect(confirmGate([clean], { ...context, orderType: reprint, lockFileKey: "design/old.png" })).toBeNull();
  });
});

describe("input parsing", () => {
  it("refuses bad quantities, prices, routes, and order types", () => {
    expect(failOf(() => parseQuantity(0))).toBe("invalid_quantity");
    expect(failOf(() => parseQuantity(1.5))).toBe("invalid_quantity");
    expect(parseQuantity("40")).toBe(40);
    expect(failOf(() => parseUnitPrice(0))).toBe("invalid_unit_price");
    expect(parseUnitPrice("")).toBeNull();
    expect(parseUnitPrice(undefined)).toBeNull();
    expect(failOf(() => parseRoute("silk"))).toBe("invalid_route");
    expect(parseRoute("")).toBeNull();
    expect(failOf(() => parseOrderType("old_print"))).toBe("invalid_order_type");
    expect(parseOrderType(null)).toBeNull();
  });
});

describe("live children", () => {
  it("lists the open children newest first", () => {
    const ordered = newestFirst([
      { kind: "receipt", id: "old", code: null, at: 10 },
      { kind: "delivery", id: "new", code: "PX-2611-001", at: 30 },
      { kind: "work_order", id: "mid", code: "SX-2611-001", at: 20 },
    ]);
    expect(ordered.map((child) => child.id)).toEqual(["new", "mid", "old"]);
  });
});
