import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { parseAllowlist } from "./lib/allowlist.mjs";

function problems(fixture) {
  const file = path.join(import.meta.dirname, "fixtures", "allowlist", fixture);
  return parseAllowlist(readFileSync(file, "utf8")).problems;
}

describe("allowlist guard fires", () => {
  it("rejects a reason under 10 characters", () => {
    const found = problems("no-reason.tsv");
    expect(found.some((problem) => problem.includes("reason is 9 characters, needs 10"))).toBe(true);
  });

  it("rejects a row with no owner", () => {
    const found = problems("no-owner.tsv");
    expect(found.some((problem) => problem.includes("has no owner"))).toBe(true);
  });

  it("rejects an expired date", () => {
    const found = problems("expired.tsv");
    expect(found.some((problem) => problem.includes("expired on 2020-01-01"))).toBe(true);
  });
});
