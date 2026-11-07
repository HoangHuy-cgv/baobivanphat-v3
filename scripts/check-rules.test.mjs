import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const scripts = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(scripts, "fixtures");

function run(script, fixture) {
  const result = spawnSync(process.execPath, [path.join(scripts, script), path.join(fixtures, fixture)], {
    encoding: "utf8",
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe("boundary guard fires", () => {
  it("S3 rejects a deep import that skips public.ts", () => {
    const { status, output } = run("check-boundaries.mjs", "S3");
    expect(status).toBe(1);
    expect(output).toContain("src/modules/alpha/views/page.ts");
    expect(output).toMatch(/S3\s+imports "\.\.\/\.\.\/beta\/model\/thing" directly/);
  });

  it("S2 rejects an import missing from manifest.depends", () => {
    const { status, output } = run("check-boundaries.mjs", "S2");
    expect(status).toBe(1);
    expect(output).toContain("src/modules/alpha/views/page.ts");
    expect(output).toMatch(/S2\s+imports module "beta" without listing it in manifest.depends/);
  });

  it("F4 rejects a view importing schema.ts", () => {
    const { status, output } = run("check-boundaries.mjs", "F4");
    expect(status).toBe(1);
    expect(output).toContain("src/modules/alpha/views/page.ts");
    expect(output).toMatch(/F4\s+views\/ imports "\.\.\/schema\.ts"/);
  });
});

describe("route parity guard fires", () => {
  it("R1 rejects a module directory with no routes.ts", () => {
    const { status, output } = run("check-routes.mjs", "R1");
    expect(status).toBe(1);
    expect(output).toContain('module directory "alpha" has no routes.ts');
  });

  it("R2 rejects a declared route the map does not list", () => {
    const { status, output } = run("check-routes.mjs", "R2");
    expect(status).toBe(1);
    expect(output).toContain("GET /api/beta/widgets is declared by beta but missing from docs/MAP.md");
  });

  it("R3 rejects a manifest that keeps a route copy", () => {
    const { status, output } = run("check-routes.mjs", "R3");
    expect(status).toBe(1);
    expect(output).toContain('declares "routes"; the manifest is data only');
  });
});

describe("size guard fires", () => {
  it("C1 rejects a file over 800 lines", () => {
    const { status, output } = run("check-lines.mjs", "C1");
    expect(status).toBe(1);
    expect(output).toContain("src/modules/budget/model/rows.ts");
    expect(output).toMatch(/C1 \d+ lines, limit 800/);
  });

  it("C2 rejects a component over 300 lines", () => {
    const { status, output } = run("check-lines.mjs", "C2");
    expect(status).toBe(1);
    expect(output).toContain("src/modules/budget/views/HugePanel.tsx");
    expect(output).toMatch(/C2 component HugePanel \d+ lines at 1, limit 300/);
  });

  it("C3 rejects a function over 120 lines", () => {
    const { status, output } = run("check-lines.mjs", "C3");
    expect(status).toBe(1);
    expect(output).toContain("src/modules/budget/model/tally.ts");
    expect(output).toMatch(/C3 function tally \d+ lines at 1, limit 120/);
  });
});
