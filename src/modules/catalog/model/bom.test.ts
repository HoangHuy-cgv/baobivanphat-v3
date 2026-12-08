import { describe, expect, it } from "vitest";

import {
  BomError,
  bomUnits,
  formatBomQuantity,
  parseBomLines,
  parseBomQuantity,
  reconcileBom,
  type StoredBomLine,
} from "./bom.ts";

function refusal(run: () => unknown): string | null {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof BomError ? error.code : "not_a_bom_error";
  }
}

describe("BOM units", () => {
  it("derives the unit from the product group", () => {
    expect(bomUnits("laminated_pouch")).toEqual({
      quantity: "meter",
      per: "piece",
    });
    expect(bomUnits("laminated_roll")).toEqual({
      quantity: "meter",
      per: "meter",
    });
    expect(bomUnits("single_film_pouch")).toEqual({
      quantity: "kg",
      per: "kg",
    });
    expect(bomUnits("tui_ngcs")).toEqual({ quantity: "piece", per: "piece" });
  });
});

describe("BOM quantities", () => {
  it("stores a decimal as whole millionths", () => {
    expect(parseBomQuantity("0.51")).toBe(510_000);
    expect(parseBomQuantity(1.5)).toBe(1_500_000);
    expect(parseBomQuantity("2")).toBe(2_000_000);
  });

  it("formats millionths without trailing zeros", () => {
    expect(formatBomQuantity(510_000)).toBe("0.51");
    expect(formatBomQuantity(1_500_000)).toBe("1.5");
    expect(formatBomQuantity(2_000_000)).toBe("2");
    expect(formatBomQuantity(125_000)).toBe("0.125");
  });

  it("refuses zero, a negative, and a seventh decimal place", () => {
    expect(refusal(() => parseBomQuantity("0"))).toBe("invalid_bom_quantity");
    expect(refusal(() => parseBomQuantity("-1"))).toBe("invalid_bom_quantity");
    expect(refusal(() => parseBomQuantity("0.0000001"))).toBe(
      "invalid_bom_quantity",
    );
  });
});

describe("BOM lines", () => {
  it("parses a line set", () => {
    expect(
      parseBomLines({
        lines: [
          { materialId: "m1", quantity: "1.5" },
          { materialId: "m2", quantity: "0.25" },
        ],
      }),
    ).toEqual([
      { materialId: "m1", quantityMicros: 1_500_000 },
      { materialId: "m2", quantityMicros: 250_000 },
    ]);
  });

  it("refuses an empty line set", () => {
    expect(refusal(() => parseBomLines({ lines: [] }))).toBe(
      "invalid_bom_lines",
    );
  });

  it("refuses the same material twice in one version", () => {
    expect(
      refusal(() =>
        parseBomLines({
          lines: [
            { materialId: "m1", quantity: "1" },
            { materialId: "m1", quantity: "2" },
          ],
        }),
      ),
    ).toBe("duplicate_bom_material");
  });

  it("refuses a line that names no material", () => {
    expect(refusal(() => parseBomLines({ lines: [{ quantity: "1" }] }))).toBe(
      "invalid_bom_lines",
    );
  });
});

const stored: readonly StoredBomLine[] = [
  { id: "line-film", materialId: "film", quantityMicros: 1_500_000 },
  { id: "line-ink", materialId: "ink", quantityMicros: 250_000 },
];

describe("reconcileBom", () => {
  it("returns unchanged when the same lines are saved again", () => {
    const next = parseBomLines({
      lines: [
        { materialId: "film", quantity: "1.5" },
        { materialId: "ink", quantity: "0.25" },
      ],
    });
    expect(reconcileBom(stored, next)).toEqual({ kind: "unchanged" });
    expect(reconcileBom(stored, next)).toEqual({ kind: "unchanged" });
  });

  it("updates a stored id when the quantity changes", () => {
    const next = parseBomLines({
      lines: [
        { materialId: "film", quantity: "1.6" },
        { materialId: "ink", quantity: "0.25" },
      ],
    });
    expect(reconcileBom(stored, next)).toEqual({
      kind: "changed",
      changes: [
        {
          kind: "update",
          id: "line-film",
          materialId: "film",
          beforeMicros: 1_500_000,
          quantityMicros: 1_600_000,
        },
      ],
    });
  });

  it("inserts a new material and removes a stored id that the next set omits", () => {
    const next = parseBomLines({
      lines: [
        { materialId: "film", quantity: "1.5" },
        { materialId: "glue", quantity: "0.125" },
      ],
    });
    expect(reconcileBom(stored, next)).toEqual({
      kind: "changed",
      changes: [
        { kind: "insert", materialId: "glue", quantityMicros: 125_000 },
        {
          kind: "remove",
          id: "line-ink",
          materialId: "ink",
          beforeMicros: 250_000,
        },
      ],
    });
  });
});
