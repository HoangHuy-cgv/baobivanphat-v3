// #e2e-results: `.audit/evidence/e2e-results.json` must prove this HEAD ran every spec green.
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const resultFile = ".audit/evidence/e2e-results.json";
const rerun = "run `pnpm test:e2e`";
const failures = [];
const fail = (message) => failures.push(message);

function headCommit() {
  const run = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" });
  if ((run.status ?? 1) !== 0) return null;
  return run.stdout.trim();
}

function specFilesOnDisk() {
  const directory = path.join(root, "tests", "e2e");
  if (!statSync(directory, { throwIfNoEntry: false })?.isDirectory()) return null;
  return readdirSync(directory)
    .filter((name) => name.endsWith(".spec.ts"))
    .map((name) => `tests/e2e/${name}`)
    .sort();
}

function recordedResults() {
  const full = path.join(root, resultFile);
  if (!statSync(full, { throwIfNoEntry: false })?.isFile()) {
    fail(`${resultFile} is missing; ${rerun}`);
    return null;
  }
  let data;
  try {
    data = JSON.parse(readFileSync(full, "utf8"));
  } catch (error) {
    fail(`${resultFile} is not valid JSON (${error instanceof Error ? error.message : String(error)}); ${rerun}`);
    return null;
  }
  const shaped =
    data !== null &&
    typeof data === "object" &&
    data.stats !== null &&
    typeof data.stats === "object" &&
    Array.isArray(data.tests) &&
    Array.isArray(data.specs);
  if (!shaped) {
    fail(`${resultFile} has no stats, tests, or specs; ${rerun}`);
    return null;
  }
  if (data.schema !== 1) {
    fail(`${resultFile} has schema ${data.schema}, expected 1; ${rerun}`);
    return null;
  }
  return data;
}

const head = headCommit();
if (head === null) fail(`cannot read HEAD with git in ${root}; ${rerun} from the repo root`);

const data = recordedResults();
if (data !== null) {
  if (typeof data.commit !== "string" || data.commit !== head) {
    fail(`${resultFile} records commit ${data.commit}, HEAD is ${head}; ${rerun} on the current commit`);
  }
  if (data.commitDirty !== false) {
    fail(`${resultFile} records commitDirty ${data.commitDirty}; commit the tree, then ${rerun}`);
  }

  const { expected, unexpected, skipped, flaky } = data.stats;
  if (unexpected !== 0 || skipped !== 0 || flaky !== 0) {
    fail(
      `${resultFile} records unexpected ${unexpected}, skipped ${skipped}, flaky ${flaky}; ${rerun} and fix every non-green test`,
    );
  }
  if (data.tests.length !== expected) {
    fail(`${resultFile} records ${data.tests.length} tests but stats.expected is ${expected}; ${rerun}`);
  }
  for (const test of data.tests) {
    if (test.status !== "passed") {
      fail(`${test.file}: "${test.title}" is ${test.status}, not passed; ${rerun} and fix it`);
    }
  }

  const onDisk = specFilesOnDisk();
  if (onDisk === null) {
    fail(`tests/e2e is missing; ${rerun}`);
  } else {
    const recorded = new Set(data.specs);
    for (const spec of onDisk) {
      if (!recorded.has(spec)) fail(`${spec} has no recorded test; ${rerun} so the run covers it`);
    }
    for (const spec of data.specs) {
      if (!onDisk.includes(spec)) fail(`${resultFile} records ${spec}, which is not on disk; ${rerun}`);
    }
  }
}

if (failures.length > 0) {
  console.error(`e2e results: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(
  `e2e results: ${data.tests.length} passed tests over ${data.specs.length} specs at ${data.commit.slice(0, 12)} (${data.startedAt})`,
);
