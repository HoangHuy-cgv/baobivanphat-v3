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

  it("accepts the canonical shared record guards in platform", () => {
    const result = run({
      "src/modules/platform/model/record.ts":
        "export function isRecord(v: unknown): v is Record<string, unknown> { return v !== null; }\nexport function isOneOf<T extends string | number>(l: readonly T[], v: unknown): v is T { return false; }\nexport function jsonRecord(v: unknown): Record<string, unknown> | null { return null; }\n",
      "src/modules/platform/route.ts":
        "export async function readJsonRecord(r: Request): Promise<Record<string, unknown> | null> { return null; }\n",
      "src/modules/platform/public.ts":
        "export { isOneOf, isRecord, jsonRecord } from './model/record.ts';\nexport { readJsonRecord } from './route.ts';\n",
      "src/modules/sales/service/session.ts":
        "import { isRecord } from '../../platform/public.ts';\nexport const ownOrder = isRecord;\n",
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Architecture OK");
  });

  it("refuses a redefined shared guard outside platform", () => {
    const result = run({
      "src/modules/platform/model/record.ts":
        "export function isRecord(v: unknown): v is Record<string, unknown> { return v !== null; }\n",
      "src/modules/platform/public.ts":
        "export { isRecord } from './model/record.ts';\n",
      "src/modules/sales/service/session.ts":
        "export function isRecord(v: unknown): v is Record<string, unknown> { return true; }\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('redefines shared guard "isRecord"');
    expect(result.stderr).toContain("platform/public.ts");
  });
});
