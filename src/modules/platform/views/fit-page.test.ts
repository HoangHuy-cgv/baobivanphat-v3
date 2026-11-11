import { describe, expect, it } from "vitest";
import { computeFit, fitRows } from "./fit-page.ts";

describe("computeFit", () => {
  it("sizes the page from the frame and clamps it", () => {
    const thead = 37;
    const ten = computeFit(thead + 2 + 49 * 10, thead);
    expect(ten.pageSize).toBe(10);
    expect(ten.padY).toBeCloseTo(13.5);

    expect(computeFit(thead + 2 + 49 * 3, thead).pageSize).toBe(8);
    expect(computeFit(thead + 2 + 49 * 40, thead).pageSize).toBe(30);
  });

  it("returns the minimum page when the frame has no room", () => {
    expect(computeFit(10, 37)).toEqual({ pageSize: 8, padY: 0 });
  });
});

describe("fitRows", () => {
  const thead = 37;
  const tenRows = Array.from({ length: 10 }, () => ({ content: 49, detail: false }));

  it("keeps the plain-table page and pad when there is no detail row", () => {
    const frame = thead + 2 + 49 * 10;
    expect(fitRows(frame, thead, tenRows, 10)).toEqual({ pageSize: 10, padY: 0 });
  });

  it("reserves a nested detail row instead of counting it as a content row", () => {
    const frame = thead + 2 + 49 * 10;
    const plain = fitRows(frame, thead, tenRows, 10);
    const nested = fitRows(
      frame,
      thead,
      [{ content: 160, detail: true }, ...tenRows],
      10,
    );
    expect(nested.pageSize).toBeLessThan(plain.pageSize);
    expect(nested.padY).toBeGreaterThanOrEqual(0);
  });
});
