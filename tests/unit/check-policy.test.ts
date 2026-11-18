import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const script = path.join(root, "scripts/check-policy.mjs");
const temps: string[] = [];

function runWithGates(rows: string[]) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "check-policy-"));
  temps.push(dir);
  const file = path.join(dir, "gates.md");
  const content = ["# Gates", "", "| Rule | Checked at |", "| :--- | :--- |", ...rows, ""].join("\n");
  writeFileSync(file, content, "utf8");
  return spawnSync(process.execPath, [script, file], { cwd: root, encoding: "utf8" });
}

afterEach(() => {
  while (temps.length > 0) {
    const dir = temps.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("check-policy.mjs", () => {
  it("passes when every citation resolves to a real file containing its #needle", () => {
    const run = runWithGates(["| Policy check | `scripts/check-policy.mjs#does not contain` |"]);
    expect(run.status).toBe(0);
    expect(run.stdout).toContain("1 rules, 1 citations, 0 broken");
  });

  it("fails when a citation omits #needle", () => {
    const run = runWithGates(["| Missing needle | `scripts/check-policy.mjs` |"]);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("without a #needle");
  });

  it("fails when a citation has an empty #needle", () => {
    const run = runWithGates(["| Empty needle | `scripts/check-policy.mjs#` |"]);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("without a #needle");
  });

  it("fails when the target file does not exist", () => {
    const run = runWithGates(["| Missing file | `scripts/does-not-exist.mjs#needle` |"]);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("does not resolve");
  });

  it("fails cleanly without crashing when the target is empty or a directory", () => {
    const emptyTarget = runWithGates(["| Empty path | `#needle` |"]);
    expect(emptyTarget.status).toBe(1);
    expect(emptyTarget.stderr).toContain("has no file path");

    const dirTarget = runWithGates(["| Directory path | `docs/features#Features` |"]);
    expect(dirTarget.status).toBe(1);
    expect(dirTarget.stderr).toContain("is not a file");
  });

  it("fails when the target file does not contain the #needle text", () => {
    const run = runWithGates(["| Wrong needle | `scripts/check-policy.mjs#definitely-absent-needle-token` |"]);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("does not contain");
  });
});
