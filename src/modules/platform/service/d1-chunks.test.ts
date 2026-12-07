import { describe, expect, it } from "vitest";

import { chunkIds, dedupeIds, D1_MAX_IN_PARAMS, queryInChunks, selectInChunks } from "./d1-chunks.ts";

describe("d1-chunks", () => {
  it("dedupes blanks and splits 250 ids into 100/100/50", () => {
    const ids = [...Array.from({ length: 250 }, (_, i) => `id-${i}`), "", "id-0"];
    expect(dedupeIds(ids)).toHaveLength(250);
    const chunks = chunkIds(dedupeIds(ids));
    expect(chunks.map((chunk) => chunk.length)).toEqual([100, 100, 50]);
    expect(chunks.flat()).toHaveLength(250);
  });

  it("selectInChunks merges per-chunk loads and short-circuits empty input", async () => {
    const seen: string[][] = [];
    const rows = await selectInChunks([...Array.from({ length: 205 }, (_, i) => `id-${i}`)], async (chunk) => {
      seen.push(chunk);
      return chunk.map((id) => ({ id }));
    });
    expect(seen.map((chunk) => chunk.length)).toEqual([100, 100, 5]);
    expect(rows).toHaveLength(205);
    expect(await selectInChunks([], async () => [{ id: "never" }])).toEqual([]);
  });

  it("queryInChunks builds one placeholder per id", async () => {
    const marks: string[] = [];
    await queryInChunks(["a", "b", "c"], async (placeholders, chunk) => {
      marks.push(placeholders);
      expect(chunk).toHaveLength(3);
      return [];
    });
    expect(marks).toEqual(["?,?,?"]);
  });

  it("keeps the D1 bound-parameter cap at 100", () => {
    expect(D1_MAX_IN_PARAMS).toBe(100);
  });
});
