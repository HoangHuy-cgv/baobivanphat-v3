import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const script = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../scripts/check-comments.mjs",
);
const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "check-comments-"));

afterAll(() => rmSync(fixtureRoot, { recursive: true, force: true }));

function run(files: Record<string, string>) {
  rmSync(path.join(fixtureRoot, "src"), { recursive: true, force: true });
  for (const [rel, source] of Object.entries(files)) {
    const file = path.join(fixtureRoot, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, source);
  }
  return spawnSync(process.execPath, [script, fixtureRoot], {
    encoding: "utf8",
  });
}

const ALLOWED = `// SPDX-License-Identifier: MIT
/** Returns the answer the screen prints. */
export const answer = 1;
// prettier-ignore
const spacing = [1,  2];
// eslint-disable-next-line no-console -- the deploy CLI prints one line -- until 2027-06-01
console.log("deploy");
// @ts-expect-error -- the upstream type omits the field the worker reads -- until 2027-06-01
const field = ({} as { field: number }).field;
// https://github.com/HoangHuy-cgv/baobivanphat-v3/issues/42 the request body stream reads once
`;

const REFUSED = `// this explains the next line
// @ts-ignore
const a = 1;
// @ts-nocheck
const b = 2;
// #needle
const c = 3;
// @generated
const d = 4;
// eslint-disable-next-line no-console
console.log("silent");
/** Internal helper. */
const e = 5;
`;

describe("check-comments", () => {
  it("passes a comment carrying one of the four allowed reasons", () => {
    const result = run({ "src/allowed.ts": ALLOWED });
    expect(result.status, result.stderr).toBe(0);
  });

  it("refuses a silent comment, a bare suppression, #needle, @generated, and JSDoc off an export", () => {
    const result = run({ "src/refused.ts": REFUSED });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("7 comment(s) with no allowed reason");
    for (const text of [
      "this explains",
      "@ts-ignore",
      "@ts-nocheck",
      "#needle",
      "@generated",
      "Internal helper",
    ]) {
      expect(result.stderr).toContain(text);
    }
  });

  it("refuses a suppression with no expiry date", () => {
    const result = run({
      "src/no-expiry.ts":
        "// eslint-disable-next-line no-console -- the deploy CLI prints one line\nconsole.log(1);\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("1 comment(s) with no allowed reason");
  });

  it("refuses a suppression with a malformed or expired date", () => {
    const malformed = run({
      "src/malformed.ts":
        "// eslint-disable-next-line no-console -- the deploy CLI prints one line -- until 2027-13-99\nconsole.log(1);\n",
    });
    expect(malformed.status).toBe(1);
    const expired = run({
      "src/expired.ts":
        "// @ts-expect-error -- the upstream type omits the field the worker reads -- until 2020-01-01\nconst field = 1;\n",
    });
    expect(expired.status).toBe(1);
  });

  it("names every allowed reason when it refuses", () => {
    const result = run({ "src/refused.ts": "// a note\n" });
    expect(result.stderr).toContain("a legal header");
    expect(result.stderr).toContain(
      "a JSDoc contract on an exported declaration",
    );
    expect(result.stderr).toContain("a lint/type suppression with a reason");
    expect(result.stderr).toContain("an issue link explaining the constraint");
  });
});
