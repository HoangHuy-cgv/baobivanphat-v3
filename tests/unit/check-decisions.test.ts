import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gate = fileURLToPath(new URL("../../scripts/check-decisions.mjs", import.meta.url));
const fixtures: string[] = [];
const HEADER = "decision\tdate\tevidence\tresult\trefs\tauthor\tclaims";
const NEW_ID = "v3-example-2026-11-16";

interface Fixture {
  claims: string;
  pin?: boolean;
}

function write(root: string, relative: string, contents: string) {
  const full = path.join(root, relative);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, contents);
}

function sourceDocument() {
  return [
    "# Reference",
    "",
    "| ID | Claim | Class | Locator |",
    "| :-- | :-- | :-- | :-- |",
    "| C1 | Meta-goal is quality times productivity | PV | S1@01:02:35 |",
    "| C18 | Every correction becomes a deterministic check | PV | S1@01:10:34 |",
    "",
    "| ID | Derived rule | Basis |",
    "| :-- | :-- | :-- |",
    "| D1 | Adopt the correction ladder as repo policy | C8, C36 |",
    "",
  ].join("\n");
}

function buildFixture({ claims, pin = true }: Fixture) {
  const root = mkdtempSync(path.join(os.tmpdir(), "decisions-gate-"));
  fixtures.push(root);
  write(root, "reference/claims.md", sourceDocument());
  write(
    root,
    "docs/decisions.tsv",
    [
      HEADER,
      "v3-legacy-2026-11-01\t2026-11-01 operator answer\tAn old rule.",
      `${NEW_ID}\t2026-11-16\tagent decision\tA new rule.\tdocs/tech/gates.md\tagent\t${claims}`,
      "",
    ].join("\n"),
  );
  write(root, "docs/tech/claims-legacy.txt", "# Existing decision IDs.\nv3-legacy-2026-11-01\n");
  if (pin) {
    const seeded = runGate(root, ["--pin"]);
    expect(seeded.status).toBe(0);
  }
  return root;
}

function runGate(root: string, args: string[] = [], env: Record<string, string> = {}) {
  return spawnSync(process.execPath, [gate, root, ...args], {
    encoding: "utf8",
    env: { ...process.env, LAUREN_TAN_DOC: path.join(root, "reference/claims.md"), ...env },
  });
}

afterAll(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
});

describe("decision claim gate", () => {
  it("passes a new row that cites pinned claim and derived IDs", () => {
    const root = buildFixture({ claims: "C1, C18 DERIVED D1" });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("claims: 2 decisions, 1/1 legacy without a claim, 1 with a claim, 3 IDs pinned");
  });

  it("fails a fabricated C99 claim ID as unknown-C99", () => {
    const root = buildFixture({ claims: "C1, C99" });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('unknown claim ID "C99"');
    expect(result.stdout).toContain(NEW_ID);
    expect(result.stdout).toContain("docs/decisions.tsv:3");
  });

  it("fails a row outside the legacy list with an empty claims cell", () => {
    const root = buildFixture({ claims: "" });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain(`${NEW_ID} has an empty claims cell`);
  });

  it("discloses an absent source and still fails a fabricated ID", () => {
    const root = buildFixture({ claims: "C99" });
    rmSync(path.join(root, "reference/claims.md"));
    const missing = path.join(root, "reference/gone.md");
    const result = runGate(root, [], { LAUREN_TAN_DOC: missing });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain(`claims: source absent at ${missing}; verifying 3 IDs against pinned `);
    expect(result.stdout).toContain('unknown claim ID "C99"');
  });

  it("fails when the pin is missing", () => {
    const root = buildFixture({ claims: "C1", pin: false });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("pin missing at");
    expect(result.stdout).toContain(path.join(root, "docs/tech/lauren-tan-claims.tsv"));
  });
});
