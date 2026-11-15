import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gate = fileURLToPath(new URL("../../scripts/check-docs.mjs", import.meta.url));
const fixtures: string[] = [];

function buildFixture(decision: string) {
  const root = mkdtempSync(path.join(os.tmpdir(), "docs-gate-"));
  fixtures.push(root);
  const files: Record<string, string> = {
    "docs/.missing-paths": "# Paths the docs may name while the file does not exist.\n",
    "docs/decisions.tsv": `decision\tdate_evidence\tresult\nv3-example-2026-11-02\t2026-11-02 operator answer\t${decision}\n`,
    "docs/business/glossary.md": "# Glossary\n",
  };
  for (const [relative, contents] of Object.entries(files)) {
    const full = path.join(root, relative);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, contents);
  }
  return root;
}

function runGate(root: string) {
  return spawnSync(process.execPath, [gate, root], { encoding: "utf8" });
}

afterAll(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
});

describe("docs gate decision log", () => {
  it("rejects a repo path written in prose that no longer exists", () => {
    const root = buildFixture("A pouch has five fields. Full matrix in docs/business/pouch-matrix.md.");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("docs/decisions.tsv:2 missing path docs/business/pouch-matrix.md");
  });

  it("accepts the same sentence when the path resolves", () => {
    const root = buildFixture("A pouch has five fields. Full matrix in docs/business/glossary.md.");
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("0 broken");
  });
});
