import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

const script = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../scripts/check-decisions.mjs",
);
const fixtureRoot = mkdtempSync(path.join(os.tmpdir(), "check-decisions-"));

afterAll(() => rmSync(fixtureRoot, { recursive: true, force: true }));

const HEADER = "id\tdate\tkind\tdecision\trefs\tauthor";

function run(files: Record<string, string>) {
  rmSync(path.join(fixtureRoot, "docs"), { recursive: true, force: true });
  for (const [rel, source] of Object.entries(files)) {
    const file = path.join(fixtureRoot, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, source);
  }
  return spawnSync(process.execPath, [script, fixtureRoot], { encoding: "utf8" });
}

const OWNER = "docs/business/flow.md";

describe("check-decisions", () => {
  it("accepts a short decision that names an existing owner", () => {
    const result = run({
      "docs/decisions.tsv": `${HEADER}\nv3-a-2026-11-25\t2026-11-25\toperator decision\tA stock count stays optional.\t${OWNER}\toperator\n`,
      [OWNER]: "# flow\n",
    });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("decisions: 1 rows, longest decision 5 words");
  });

  it("refuses a decision that restates the rule past the cap", () => {
    const long = Array.from({ length: 61 }, (_, index) => `w${index}`).join(" ");
    const result = run({
      "docs/decisions.tsv": `${HEADER}\nv3-a-2026-11-25\t2026-11-25\toperator decision\t${long}\t${OWNER}\toperator\n`,
      [OWNER]: "# flow\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("61 words");
  });

  it("refuses a ref that does not exist", () => {
    const result = run({
      "docs/decisions.tsv": `${HEADER}\nv3-a-2026-11-25\t2026-11-25\toperator decision\tA stock count stays optional.\tdocs/business/gone.md\toperator\n`,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('ref "docs/business/gone.md" does not exist');
  });

  it("refuses a doc that cites a decision with no row", () => {
    const result = run({
      "docs/decisions.tsv": `${HEADER}\nv3-a-2026-11-25\t2026-11-25\toperator decision\tA stock count stays optional.\t${OWNER}\toperator\n`,
      [OWNER]: "# flow\nSee `v3-gone-2026-11-01`.\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('cites "v3-gone-2026-11-01", which has no row');
  });

  it("refuses a duplicate id", () => {
    const row = `v3-a-2026-11-25\t2026-11-25\toperator decision\tA stock count stays optional.\t${OWNER}\toperator\n`;
    const result = run({
      "docs/decisions.tsv": `${HEADER}\n${row}${row}`,
      [OWNER]: "# flow\n",
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('duplicate id "v3-a-2026-11-25"');
  });
});
