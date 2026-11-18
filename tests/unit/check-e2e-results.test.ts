import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const gateScript = fileURLToPath(new URL("../../scripts/check-e2e-results.mjs", import.meta.url));
const resultsFile = ".audit/evidence/e2e-results.json";
const scopeFile = ".audit/evidence/e2e-scope.json";
const specBody = "export {};\n";
const specSha256 = createHash("sha256").update(specBody).digest("hex");

interface RecordedTest {
  file: string;
  title: string;
  status: string;
  durationMs: number;
}

interface RecordedSpec {
  file: string;
  sha256?: string;
}

interface Results {
  schema: number;
  commit: string;
  commitDirty: boolean;
  startedAt: string;
  durationMs: number;
  stats: { expected: number; unexpected: number; skipped: number; flaky: number };
  specs: RecordedSpec[];
  tests: RecordedTest[];
}

const passingTests: RecordedTest[] = [
  { file: "tests/e2e/alpha.spec.ts", title: "alpha one", status: "passed", durationMs: 1200 },
  { file: "tests/e2e/alpha.spec.ts", title: "alpha two", status: "passed", durationMs: 800 },
  { file: "tests/e2e/beta.spec.ts", title: "beta one", status: "passed", durationMs: 400 },
];

function specRecord(file: string, sha256 = specSha256): RecordedSpec {
  return { file, sha256 };
}

const passingSpecs: RecordedSpec[] = [specRecord("tests/e2e/alpha.spec.ts"), specRecord("tests/e2e/beta.spec.ts")];

const fixtures: string[] = [];

function write(root: string, relative: string, contents: string) {
  const full = path.join(root, relative);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, contents);
}

function git(root: string, args: string[]): string {
  const env = { ...process.env, HOME: root, GIT_CONFIG_NOSYSTEM: "1" };
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8", env });
  expect(run.status, run.stderr).toBe(0);
  return (run.stdout ?? "").trim();
}

function writeResults(root: string, overrides: Partial<Results>) {
  const base: Results = {
    schema: 2,
    commit: "",
    commitDirty: false,
    startedAt: "",
    durationMs: 2400,
    stats: { expected: 3, unexpected: 0, skipped: 0, flaky: 0 },
    specs: passingSpecs,
    tests: passingTests,
  };
  write(root, resultsFile, `${JSON.stringify({ ...base, ...overrides }, null, 2)}\n`);
}

function buildFixture(): { root: string; commit: string; committedAt: string; startedAt: string } {
  const root = mkdtempSync(path.join(os.tmpdir(), "e2e-results-"));
  fixtures.push(root);
  write(root, "tests/e2e/alpha.spec.ts", specBody);
  write(root, "tests/e2e/beta.spec.ts", specBody);
  git(root, ["init", "-q"]);
  git(root, ["add", "-A"]);
  git(root, [
    "-c",
    "user.name=gate",
    "-c",
    "user.email=gate@example.test",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-q",
    "-m",
    "fixture",
  ]);
  const commit = git(root, ["rev-parse", "HEAD"]);
  const committedAt = git(root, ["log", "-1", "--format=%cI"]);
  const startedAt = new Date(Date.parse(committedAt) + 1000).toISOString();
  writeResults(root, { commit, startedAt });
  return { root, commit, committedAt, startedAt };
}

function runGate(root: string) {
  return spawnSync(process.execPath, [gateScript, root], { encoding: "utf8" });
}

function writeScope(root: string, scope: unknown) {
  write(root, scopeFile, `${JSON.stringify(scope, null, 2)}\n`);
}

function alphaOnlyResults(commit: string, startedAt: string) {
  return {
    commit,
    startedAt,
    stats: { expected: 2, unexpected: 0, skipped: 0, flaky: 0 },
    specs: [specRecord("tests/e2e/alpha.spec.ts")],
    tests: passingTests.filter((test) => test.file === "tests/e2e/alpha.spec.ts"),
  };
}

afterAll(() => {
  for (const root of fixtures) rmSync(root, { recursive: true, force: true });
});

describe("e2e results gate", () => {
  it("passes a green result file for this commit", () => {
    const { root, commit } = buildFixture();
    writeScope(root, { version: 1, base: commit, changed: [], specs: [], full: true });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("e2e results: 3 passed tests over 2 specs");
  });

  it("fails when the result file is missing", () => {
    const { root } = buildFixture();
    rmSync(path.join(root, resultsFile));
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} is missing; run \`pnpm test:e2e\``);
  });

  it("fails when the result file names another commit", () => {
    const { root, commit } = buildFixture();
    const foreign = "0".repeat(40);
    writeResults(root, { commit: foreign });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} records commit ${foreign}, HEAD is ${commit}`);
  });

  it("fails when the tree was dirty during the run", () => {
    const { root, commit } = buildFixture();
    writeResults(root, { commit, commitDirty: true });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("records commitDirty true; commit the tree, then run `pnpm test:e2e`");
  });

  it("fails when the run started before the commit existed", () => {
    const { root, commit, committedAt } = buildFixture();
    const startedAt = new Date(Date.parse(committedAt) - 60000).toISOString();
    writeResults(root, { commit, startedAt });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} started at ${startedAt}, before HEAD`);
  });

  it("fails when the run records no start time", () => {
    const { root, commit } = buildFixture();
    writeResults(root, { commit, startedAt: undefined });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} has no startedAt; run \`pnpm test:e2e\``);
  });

  it("fails when a spec hash does not match the file on disk", () => {
    const { root, commit } = buildFixture();
    writeResults(root, {
      commit,
      specs: [specRecord("tests/e2e/alpha.spec.ts", "0".repeat(64)), specRecord("tests/e2e/beta.spec.ts")],
    });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      `tests/e2e/alpha.spec.ts is ${"0".repeat(12)} in ${resultsFile} but ${specSha256.slice(0, 12)} on disk; run \`pnpm test:e2e\``,
    );
  });

  it("fails when a spec on disk has no recorded hash", () => {
    const { root, commit } = buildFixture();
    writeResults(root, {
      commit,
      specs: [{ file: "tests/e2e/alpha.spec.ts" }, specRecord("tests/e2e/beta.spec.ts")],
    });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      `${resultsFile} records no sha256 for tests/e2e/alpha.spec.ts; run \`pnpm test:e2e\``,
    );
  });

  it("fails a schema 1 result file", () => {
    const { root, commit, startedAt } = buildFixture();
    writeResults(root, { commit, startedAt, schema: 1, specs: passingSpecs.map((spec) => ({ file: spec.file })) });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} has schema 1, expected 2; run \`pnpm test:e2e\``);
  });

  it("fails when a test did not pass", () => {
    const { root, commit } = buildFixture();
    writeResults(root, {
      commit,
      tests: passingTests.map((test) => (test.title === "alpha two" ? { ...test, status: "failed" } : test)),
    });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('"alpha two" is failed, not passed');
  });

  it("fails when the test count does not match the stats", () => {
    const { root, commit } = buildFixture();
    writeResults(root, { commit, tests: passingTests.slice(0, 2) });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`records 2 tests but stats.expected is 3`);
  });

  it("fails when a spec on disk has no recorded run", () => {
    const { root } = buildFixture();
    write(root, "tests/e2e/gamma.spec.ts", "export {};\n");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`tests/e2e/gamma.spec.ts has no recorded test`);
  });

  it("fails when the result names a spec no longer on disk", () => {
    const { root, commit } = buildFixture();
    writeResults(root, { commit, specs: [...passingSpecs, specRecord("tests/e2e/gamma.spec.ts")] });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} records tests/e2e/gamma.spec.ts, which is not on disk`);
  });

  it("fails when the recorded file is unreadable", () => {
    const { root } = buildFixture();
    write(root, resultsFile, "{ not json\n");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${resultsFile} is not valid JSON`);
  });

  it("passes a scoped run that covers its scope file", () => {
    const { root, commit, startedAt } = buildFixture();
    writeResults(root, alphaOnlyResults(commit, startedAt));
    writeScope(root, { version: 1, base: commit, changed: [], specs: ["tests/e2e/alpha.spec.ts"], full: false });
    const result = runGate(root);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("scope 1 spec");
  });

  it("fails a scoped run that misses a scope spec", () => {
    const { root, commit, startedAt } = buildFixture();
    writeResults(root, alphaOnlyResults(commit, startedAt));
    writeScope(root, {
      version: 1,
      base: commit,
      changed: [],
      specs: ["tests/e2e/alpha.spec.ts", "tests/e2e/beta.spec.ts"],
      full: false,
    });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("tests/e2e/beta.spec.ts has no recorded test");
  });

  it("fails when the scope file is unreadable", () => {
    const { root } = buildFixture();
    write(root, scopeFile, "{ not json\n");
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${scopeFile} is not valid JSON`);
  });

  it("fails an empty scope that claims to be scoped", () => {
    const { root, commit, startedAt } = buildFixture();
    writeResults(root, alphaOnlyResults(commit, startedAt));
    writeScope(root, { version: 1, base: commit, changed: [], specs: [], full: false });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("names an empty scope with full false");
  });

  it("fails when the scope file is missing", () => {
    const { root } = buildFixture();
    rmSync(path.join(root, scopeFile), { force: true });
    const result = runGate(root);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`${scopeFile} is missing`);
  });
});
