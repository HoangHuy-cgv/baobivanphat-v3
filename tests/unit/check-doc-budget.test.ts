import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "../..");
const script = path.join(root, "scripts", "check-doc-budget.mjs");

const fixtures: string[] = [];

afterAll(() => {
  for (const dir of fixtures) rmSync(dir, { recursive: true, force: true });
});

function writeFixtureFile(fixtureRoot: string, rel: string, text: string) {
  const file = path.join(fixtureRoot, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
}

function fixtureRoot(mutate?: (dir: string) => void): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "check-doc-budget-"));
  fixtures.push(dir);
  writeFixtureFile(dir, "AGENTS.md", "# Agents\n");
  writeFixtureFile(
    dir,
    ".agents/skills/verify-baobivanphat-v3/SKILL.md",
    "# Verify\n",
  );
  writeFixtureFile(
    dir,
    ".agents/skills/verify-baobivanphat-v3/features/README.md",
    "# Map\n",
  );
  writeFixtureFile(
    dir,
    ".agents/skills/verify-baobivanphat-v3/features/sales.md",
    "# Sales\n",
  );
  mutate?.(dir);
  return dir;
}

function run(fixture?: string) {
  return spawnSync(process.execPath, fixture ? [script, fixture] : [script], {
    cwd: root,
    encoding: "utf8",
    timeout: 60000,
  });
}

describe("check-doc-budget fixtures", () => {
  it("passes under every budget and excludes glossary/flow from features", () => {
    const dir = fixtureRoot((fixture) => {
      writeFixtureFile(
        fixture,
        ".agents/skills/verify-baobivanphat-v3/features/glossary.md",
        "x".repeat(90000),
      );
      writeFixtureFile(
        fixture,
        ".agents/skills/verify-baobivanphat-v3/features/flow.md",
        "y".repeat(90000),
      );
    });
    const result = run(dir);
    expect(result.stdout).toContain("doc-budget:");
    expect(result.status).toBe(0);
  });

  it("fails when AGENTS.md exceeds 8192 B", () => {
    const dir = fixtureRoot((fixture) => {
      writeFixtureFile(fixture, "AGENTS.md", "x".repeat(8193));
    });
    const result = run(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("AGENTS.md");
    expect(result.stderr).toContain("8192");
  });

  it("fails when the verify SKILL exceeds 17408 B", () => {
    const dir = fixtureRoot((fixture) => {
      writeFixtureFile(
        fixture,
        ".agents/skills/verify-baobivanphat-v3/SKILL.md",
        "x".repeat(17409),
      );
    });
    const result = run(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("verify-baobivanphat-v3/SKILL.md");
    expect(result.stderr).toContain("17408");
  });

  it("fails when the features aggregate exceeds 80000 B", () => {
    const dir = fixtureRoot((fixture) => {
      writeFixtureFile(
        fixture,
        ".agents/skills/verify-baobivanphat-v3/features/sales.md",
        "x".repeat(80001),
      );
    });
    const result = run(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("features/");
    expect(result.stderr).toContain("80000");
  });

  it("fails when AGENTS.md is missing", () => {
    const dir = fixtureRoot((fixture) => {
      rmSync(path.join(fixture, "AGENTS.md"));
    });
    const result = run(dir);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("AGENTS.md");
    expect(result.stderr).toContain("missing");
  });
});

describe("check-doc-budget live repo", () => {
  it("passes on the real tree", () => {
    const result = run();
    expect(result.stdout).toContain("doc-budget:");
    expect(result.stdout).toContain("8192");
    expect(result.stdout).toContain("17408");
    expect(result.stdout).toContain("80000");
    expect(result.status).toBe(0);
  });

  it("is wired into check.mjs with the scripts syntax gate", () => {
    const check = readFileSync(path.join(root, "scripts", "check.mjs"), "utf8");
    expect(check).toContain("node scripts/check-doc-budget.mjs");
    expect(check).toContain("node --check");
    expect(check).toContain('find scripts -name "*.mjs"');
    expect(check).not.toContain("scripts/**/*.mjs");
    expect(check).toContain("node scripts/check-tla-freshness.mjs");
  });
});
