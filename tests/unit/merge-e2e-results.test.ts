import { describe, expect, it } from "vitest";

import { mergeResults, type E2eResults } from "../../scripts/merge-e2e-results.mjs";

function shard(partial: Partial<E2eResults>): E2eResults {
  return {
    schema: 2,
    commit: "a".repeat(40),
    commitDirty: false,
    startedAt: "2026-11-18T07:00:00.000Z",
    durationMs: 1000,
    stats: { expected: 1, unexpected: 0, skipped: 0, flaky: 0 },
    specs: [{ file: "tests/e2e/alpha.spec.ts", sha256: "b".repeat(64) }],
    tests: [{ file: "tests/e2e/alpha.spec.ts", title: "one", status: "passed", durationMs: 10 }],
    ...partial,
  };
}

describe("merge e2e results", () => {
  it("unions specs and concatenates tests", () => {
    const merged = mergeResults([
      shard({}),
      shard({
        startedAt: "2026-11-18T07:01:00.000Z",
        durationMs: 2000,
        specs: [{ file: "tests/e2e/beta.spec.ts", sha256: "c".repeat(64) }],
        tests: [{ file: "tests/e2e/beta.spec.ts", title: "one", status: "passed", durationMs: 20 }],
      }),
    ]);
    expect(merged.schema).toBe(2);
    expect(merged.commit).toBe("a".repeat(40));
    expect(merged.commitDirty).toBe(false);
    expect(merged.startedAt).toBe("2026-11-18T07:00:00.000Z");
    expect(merged.durationMs).toBe(3000);
    expect(merged.stats).toEqual({ expected: 2, unexpected: 0, skipped: 0, flaky: 0 });
    expect(merged.specs.map((spec) => spec.file)).toEqual(["tests/e2e/alpha.spec.ts", "tests/e2e/beta.spec.ts"]);
    expect(merged.tests.map((test) => test.title)).toEqual(["one", "one"]);
  });

  it("carries red stats so the gate fails the merged run", () => {
    const merged = mergeResults([
      shard({}),
      shard({
        stats: { expected: 1, unexpected: 1, skipped: 0, flaky: 0 },
        specs: [{ file: "tests/e2e/beta.spec.ts", sha256: "c".repeat(64) }],
        tests: [{ file: "tests/e2e/beta.spec.ts", title: "one", status: "failed", durationMs: 20 }],
      }),
    ]);
    expect(merged.stats.unexpected).toBe(1);
    expect(merged.tests.map((test) => test.status)).toContain("failed");
  });

  it("tolerates an empty shard", () => {
    const merged = mergeResults([
      shard({ specs: [], tests: [], stats: { expected: 0, unexpected: 0, skipped: 0, flaky: 0 } }),
      shard({}),
    ]);
    expect(merged.tests).toHaveLength(1);
    expect(merged.specs.map((spec) => spec.file)).toEqual(["tests/e2e/alpha.spec.ts"]);
  });

  it("refuses shards from different commits", () => {
    expect(() => mergeResults([shard({}), shard({ commit: "d".repeat(40) })])).toThrow("expected aaaa");
  });

  it("refuses a dirty shard", () => {
    expect(() => mergeResults([shard({ commitDirty: true })])).toThrow("dirty tree");
  });

  it("refuses the same spec with two hashes", () => {
    expect(() =>
      mergeResults([shard({}), shard({ specs: [{ file: "tests/e2e/alpha.spec.ts", sha256: "e".repeat(64) }] })]),
    ).toThrow("two sha256 values");
  });

  it("refuses an empty shard list", () => {
    expect(() => mergeResults([])).toThrow("no shard files");
  });
});
