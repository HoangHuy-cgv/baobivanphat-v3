import { describe, expect, it } from "vitest";

import { runBatchChanges, runChanges, type RunResult } from "./idempotency.ts";

describe("runChanges", () => {
  it("reads the change count from a run result", () => {
    const result: RunResult = { meta: { changes: 1 } };
    expect(runChanges(result)).toBe(1);
    expect(runChanges({ meta: { changes: 0 } })).toBe(0);
    expect(runChanges({ meta: { changes: "2" } })).toBe(2);
  });

  it("treats a missing result or meta as zero changes", () => {
    expect(runChanges(undefined)).toBe(0);
    expect(runChanges(null)).toBe(0);
    expect(runChanges({})).toBe(0);
    expect(runChanges({ meta: undefined })).toBe(0);
    expect(runChanges({ meta: { changes: undefined } })).toBe(0);
    expect(runChanges("not a result")).toBe(0);
  });
});

describe("runBatchChanges", () => {
  it("reads the change count at the requested index", () => {
    const results: RunResult[] = [
      { meta: { changes: 0 } },
      { meta: { changes: 1 } },
    ];
    expect(runBatchChanges(results, 0)).toBe(0);
    expect(runBatchChanges(results, 1)).toBe(1);
  });

  it("treats a missing batch or index as zero changes", () => {
    expect(runBatchChanges(undefined, 0)).toBe(0);
    expect(runBatchChanges([], 0)).toBe(0);
    expect(runBatchChanges([{ meta: { changes: 1 } }], 5)).toBe(0);
  });
});
