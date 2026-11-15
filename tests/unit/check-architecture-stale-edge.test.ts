import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gate = fileURLToPath(new URL("../../scripts/check-architecture.mjs", import.meta.url));
const fixtures: string[] = [];

function buildFixture(alphaIndex: string, alphaCss = "") {
  const root = mkdtempSync(path.join(os.tmpdir(), "arch-gate-"));
  fixtures.push(root);
  const files: Record<string, string> = {
    "src/modules/alpha/manifest.ts": `export const manifest = { name: "alpha", depends: ["beta"], ownedTables: [] } as const;`,
    "src/modules/beta/manifest.ts": `export const manifest = { name: "beta", depends: [], ownedTables: [] } as const;`,
    "src/modules/beta/public.ts": `export const beta = "beta";`,
    "src/modules/beta/public.css": `.beta-published { color: black; }\n`,
    "src/modules/beta/views/kit.css": `.beta-internal { color: black; }\n`,
    "src/modules/alpha/index.ts": alphaIndex,
    "src/modules/alpha/screens.css": alphaCss,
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

describe("architecture gate public.css surface", () => {
  it("accepts a cross-module stylesheet import of the published surface", () => {
    const root = buildFixture(`export const alpha = "alpha";\n`, `@import "../beta/public.css";\n`);
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stderr).toBe("");
  });

  it("rejects a cross-module stylesheet import that bypasses the published surface", () => {
    const root = buildFixture(
      `export const alpha = "alpha";\n`,
      `/* screens */\n@import "../beta/views/kit.css";\n`,
    );
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("beta/public.css");
    expect(result.stderr).toContain("src/modules/alpha/screens.css:2");
  });

  it("rejects the url() form of a bypassing import", () => {
    const root = buildFixture(
      `export const alpha = "alpha";\n`,
      `@import url("../beta/views/kit.css");\n`,
    );
    const result = runGate(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('imports "beta/views/kit.css"');
  });
});
