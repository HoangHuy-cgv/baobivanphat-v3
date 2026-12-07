import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const script = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../scripts/check-architecture.mjs",
);
const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "check-architecture-"));

afterAll(() => rmSync(fixtureRoot, { recursive: true, force: true }));

function run(files: Record<string, string>) {
  rmSync(path.join(fixtureRoot, "src"), { recursive: true, force: true });
  for (const [rel, source] of Object.entries(files)) {
    const file = path.join(fixtureRoot, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, source);
  }
  return spawnSync(process.execPath, [script, fixtureRoot], { encoding: "utf8" });
}

describe("check-architecture", () => {
  it("accepts a cross-module import through public.ts", () => {
    const result = run({
      "src/modules/a/public.ts": "export const a = 1;\n",
      "src/modules/b/public.ts": 'import { a } from "../a/public";\nexport const b = a;\n',
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Architecture OK");
  });

  it("refuses an import of another module's internals", () => {
    const result = run({
      "src/modules/a/model/secret.ts": "export const secret = 1;\n",
      "src/modules/b/model/use.ts":
        'import { secret } from "../../a/model/secret";\nexport const use = secret;\n',
    });
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain("reachable only through its public.ts");
  });

  it("refuses a cycle across public surfaces", () => {
    const result = run({
      "src/modules/a/public.ts": 'import { b } from "../b/public";\nexport const a = b;\n',
      "src/modules/b/public.ts": 'import { a } from "../a/public";\nexport const b = a;\n',
    });
    expect(result.status, result.stderr).toBe(1);
    expect(result.stderr).toContain("cycle");
  });

  it("accepts a D1 IN list routed through chunkIds", () => {
    const result = run({
      "src/modules/platform/public.ts": "export const x = 1;\n",
      "src/modules/platform/service/d1-chunks.ts": "export const D1_MAX_IN_PARAMS = 100;\n",
      "src/modules/sales/service/orders.ts":
        'import { inArray } from "drizzle-orm";\nimport { chunkIds } from "../../platform/public";\n' +
        "export async function f(db, ids) {\n  const out = [];\n  for (const chunk of chunkIds(ids)) {\n" +
        "    out.push(await db.where(inArray('id', chunk)));\n  }\n  return out;\n}\n",
    });
    expect(result.status, result.stderr).toBe(0);
  });

  it("refuses a D1 IN list that bypasses the chunk helper", () => {
    const result = run({
      "src/modules/sales/service/orders.ts":
        'import { inArray } from "drizzle-orm";\nexport async function f(db, ids) {\n' +
        "  return db.where(inArray('id', ids));\n}\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("chunkIds");
  });

  it("refuses a local D1 chunk duplicate", () => {
    const result = run({
      "src/modules/sales/service/orders.ts":
        "const D1_MAX_PARAMS = 100;\nexport const x = D1_MAX_PARAMS;\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("local D1 chunk");
  });

  it("refuses a tree that builds IN lists with the helper deleted", () => {
    const result = run({
      "src/modules/platform/public.ts": "export const x = 1;\n",
      "src/modules/sales/service/orders.ts":
        'import { inArray } from "drizzle-orm";\nimport { chunkIds } from "../../platform/public";\n' +
        "export async function f(db, ids) {\n  const out = [];\n  for (const chunk of chunkIds(ids)) {\n" +
        "    out.push(await db.where(inArray('id', chunk)));\n  }\n  return out;\n}\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("d1-chunks.ts: missing");
  });
});
