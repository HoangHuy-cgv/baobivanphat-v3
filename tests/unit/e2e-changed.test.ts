import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

import { resolveE2EScope } from "../../scripts/e2e-changed.mjs";

const helper = fileURLToPath(new URL("../../scripts/e2e-changed.mjs", import.meta.url));
const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const fixtures: string[] = [];

function write(root: string, relative: string, contents: string) {
  const full = path.join(root, relative);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, contents);
}

function git(root: string, args: string[]) {
  const env = { ...process.env, HOME: root, GIT_CONFIG_NOSYSTEM: "1" };
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8", env });
  expect(run.status, run.stderr).toBe(0);
  return (run.stdout ?? "").trim();
}

function buildFixture(): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "e2e-scope-"));
  fixtures.push(root);
  write(root, "tests/e2e/alpha.spec.ts", 'import { test } from "./fixture.ts";\ntest("one", async () => {});\n// /api/sales/orders\n');
  write(root, "src/modules/sales/routes.ts", 'export const routes = [{ path: "/api/sales/orders" }];\n');
  write(root, "docs/FEATURES.md", "# Features\n");
  git(root, ["init", "-q"]);
  git(root, ["add", "-A"]);
  git(root, [
    "-c",
    "user.name=scope",
    "-c",
    "user.email=scope@example.test",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-q",
    "-m",
    "fixture",
  ]);
  return root;
}

function scopeFor(root: string) {
  const out = path.join(root, ".audit", "scope.json");
  const result = spawnSync(process.execPath, [helper, "--root", root, "--scope-out", out], { encoding: "utf8" });
  expect(result.status, result.stderr).toBe(0);
  return JSON.parse(readFileSync(out, "utf8"));
}

afterAll(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
});

describe("e2e scope helper", () => {
  it("maps a docs-only change to the smoke spec", () => {
    const root = buildFixture();
    write(root, "docs/note.md", "note\n");
    const scope = scopeFor(root);
    expect(scope.full).toBe(false);
    expect(scope.specs).toEqual(["tests/e2e/first-sign-in.spec.ts"]);
  });

  it("maps a unit-test-only change to the smoke spec", () => {
    const root = buildFixture();
    write(root, "tests/unit/sample.test.ts", "test\n");
    const scope = scopeFor(root);
    expect(scope.full).toBe(false);
    expect(scope.specs).toEqual(["tests/e2e/first-sign-in.spec.ts"]);
  });

  it("skips the browser suite in CI for a docs-only change only", () => {
    const root = buildFixture();
    write(root, "docs/note.md", "note\n");
    const skip = (dir: string) => spawnSync(process.execPath, [helper, "--root", dir, "--skip"], { encoding: "utf8" }).stdout.trim();
    expect(skip(root)).toBe("true");
    write(root, "src/modules/sales/routes.ts", 'export const routes = [{ path: "/api/sales/orders" }, { path: "/api/sales/x" }];\n');
    expect(skip(root)).toBe("false");
    const core = buildFixture();
    write(core, "docs/business/glossary.md", "# Glossary\n");
    expect(skip(core)).toBe("false");
    const workflow = buildFixture();
    write(workflow, ".github/workflows/check.yml", "name: check\n");
    expect(skip(workflow)).toBe("false");
    expect(scopeFor(workflow).specs).toEqual(["tests/e2e/first-sign-in.spec.ts"]);
  });

  it("keeps production migration scripts on the full suite", () => {
    const root = buildFixture();
    write(root, "scripts/lib/d1-migrations.mjs", "migration\n");
    const scope = scopeFor(root);
    expect(scope.full).toBe(true);
    expect(scope.specs).toEqual([]);
  });

  it("maps a module change to the specs covering its routes", () => {
    const root = buildFixture();
    write(root, "src/modules/sales/patch.txt", "patch\n");
    const scope = scopeFor(root);
    expect(scope.full).toBe(false);
    expect(scope.specs).toEqual(["tests/e2e/alpha.spec.ts"]);
  });

  it("expands changed modules transitively through manifest depends in synthetic fixtures", () => {
    const root = buildFixture();
    write(root, "src/modules/shared/manifest.ts", 'export const manifest = { name: "shared", depends: [], ownedTables: [] } as const;\n');
    write(root, "src/modules/mid/manifest.ts", 'export const manifest = { name: "mid", depends: ["shared"], ownedTables: [] } as const;\n');
    write(root, "src/modules/sales/manifest.ts", 'export const manifest = { name: "sales", depends: ["mid"], ownedTables: [] } as const;\n');
    write(root, "src/modules/unrelated/manifest.ts", 'export const manifest = { name: "unrelated", depends: [], ownedTables: [] } as const;\n');
    write(root, "src/modules/unrelated/routes.ts", 'export const routes = [{ path: "/api/unrelated/items" }];\n');
    write(root, "tests/e2e/unrelated.spec.ts", 'import { test } from "./fixture.ts";\ntest("u", async () => {});\n// /api/unrelated/items\n');
    git(root, ["add", "-A"]);
    git(root, [
      "-c",
      "user.name=scope",
      "-c",
      "user.email=scope@example.test",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "-q",
      "-m",
      "manifests",
    ]);

    const direct = resolveE2EScope(["src/modules/shared/model.ts"], root);
    expect(direct.full).toBe(false);
    expect(direct.modules).toEqual(["mid", "sales", "shared"]);
    expect(direct.specs).toEqual(["tests/e2e/alpha.spec.ts"]);

    write(root, "src/modules/shared/model.ts", "export const shared = 1;\n");
    const cli = scopeFor(root);
    expect(cli.full).toBe(false);
    expect(cli.specs).toEqual(["tests/e2e/alpha.spec.ts"]);
  });

  it("handles fixtures without src/modules gracefully", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "e2e-scope-empty-"));
    fixtures.push(root);
    const scope = resolveE2EScope(["docs/note.md"], root);
    expect(scope.full).toBe(false);
    expect(scope.skip).toBe(true);
    expect(scope.specs).toEqual(["tests/e2e/first-sign-in.spec.ts"]);
  });

  it("expands real repo modules like cash through manifest depends to dependent E2E specs", () => {
    const scope = resolveE2EScope(["src/modules/cash/service/vouchers.ts"], repoRoot);
    expect(scope.full).toBe(false);
    expect(scope.modules).toEqual(["cash", "money", "production", "purchase", "sales"]);
    expect(scope.specs).toEqual([
      "tests/e2e/inventory.spec.ts",
      "tests/e2e/money.spec.ts",
      "tests/e2e/production-board.spec.ts",
      "tests/e2e/purchase-drawer-money.spec.ts",
      "tests/e2e/purchase.spec.ts",
      "tests/e2e/quotations.spec.ts",
      "tests/e2e/sales-edit-history.spec.ts",
      "tests/e2e/sales.spec.ts",
    ]);
  });
});
