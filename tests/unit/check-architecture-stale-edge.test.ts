import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gate = fileURLToPath(new URL("../../scripts/check-architecture.mjs", import.meta.url));
const fixtures: string[] = [];

function buildFixture(alphaIndex: string) {
  const root = mkdtempSync(path.join(os.tmpdir(), "arch-gate-"));
  fixtures.push(root);
  const files: Record<string, string> = {
    "src/modules/alpha/manifest.ts": `export const manifest = { name: "alpha", depends: ["beta"], ownedTables: [] } as const;`,
    "src/modules/beta/manifest.ts": `export const manifest = { name: "beta", depends: [], ownedTables: [] } as const;`,
    "src/modules/beta/public.ts": `export const beta = "beta";`,
    "src/modules/alpha/index.ts": alphaIndex,
  };
  for (const [rel, contents] of Object.entries(files)) {
    const full = path.join(root, rel);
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

describe("architecture gate stale depends edge", () => {
  it("accepts a fixture whose declared edge its code imports", () => {
    const root = buildFixture(`import { beta } from "../beta/public.ts";\nexport const alpha = beta;\n`);
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("rejects a fixture whose declared edge nothing imports as stale", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`);
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('"beta"');
  });
});
