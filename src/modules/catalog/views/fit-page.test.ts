import { describe, expect, it } from "vitest";
import { computeFit } from "./fit-page.ts";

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
