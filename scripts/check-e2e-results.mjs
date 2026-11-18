// #e2e-results
// #e2e-scope
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const resultFile = ".audit/evidence/e2e-results.json";
const scopeFile = ".audit/evidence/e2e-scope.json";
const rerun = "run `pnpm test:e2e`";
const failures = [];
const fail = (message) => failures.push(message);

function git(...args) {
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8" });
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

function specSha256(file) {
  return createHash("sha256").update(readFileSync(path.join(root, file))).digest("hex");
}

function readScope() {
  const full = path.join(root, scopeFile);
  if (!statSync(full, { throwIfNoEntry: false })?.isFile()) {
    fail(`${scopeFile} is missing; run node scripts/e2e-changed.mjs --scope-out ${scopeFile}`);
    return null;
  }
  let data;
  try {
    data = JSON.parse(readFileSync(full, "utf8"));
  } catch (error) {
    fail(`${scopeFile} is not valid JSON (${error instanceof Error ? error.message : String(error)}); run node scripts/e2e-changed.mjs --scope-out ${scopeFile}`);
    return null;
  }
  const shaped =
    data !== null &&
    typeof data === "object" &&
    typeof data.full === "boolean" &&
    Array.isArray(data.specs) &&
    data.specs.every((spec) => typeof spec === "string" && spec !== "");
  if (!shaped) {
    fail(`${scopeFile} has no full flag or specs list; run node scripts/e2e-changed.mjs --scope-out ${scopeFile}`);
    return null;
  }
  if (data.full === false && data.specs.length === 0) {
    fail(`${scopeFile} names an empty scope with full false; run node scripts/e2e-changed.mjs --scope-out ${scopeFile}`);
    return null;
  }
  return data;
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
  if (data.schema !== 2) {
    fail(`${resultFile} has schema ${data.schema}, expected 2; ${rerun}`);
    return null;
  }
  return data;
}

const head = git("rev-parse", "HEAD");
if (head === null || head === "") fail(`cannot read HEAD with git in ${root}; ${rerun} from the repo root`);

const committedAtRaw = git("log", "-1", "--format=%cI");
const committedAt = committedAtRaw === null || committedAtRaw === "" ? null : Date.parse(committedAtRaw);
if (committedAt === null || Number.isNaN(committedAt)) {
  fail(`cannot read HEAD's committer time with git in ${root}; ${rerun} from the repo root`);
}

const data = recordedResults();
let scope = null;
if (data !== null) {
  if (typeof data.commit !== "string" || data.commit !== head) {
    fail(`${resultFile} records commit ${data.commit}, HEAD is ${head}; ${rerun} on the current commit`);
  }
  if (data.commitDirty !== false) {
    fail(`${resultFile} records commitDirty ${data.commitDirty}; commit the tree, then ${rerun}`);
  }

  if (typeof data.startedAt !== "string" || data.startedAt === "") {
    fail(`${resultFile} has no startedAt; ${rerun}`);
  } else if (Number.isNaN(Date.parse(data.startedAt))) {
    fail(`${resultFile} startedAt "${data.startedAt}" is not a date; ${rerun}`);
  } else if (committedAt !== null && !Number.isNaN(committedAt) && Date.parse(data.startedAt) < committedAt) {
    fail(
      `${resultFile} started at ${data.startedAt}, before HEAD ${head?.slice(0, 12)} was committed at ${new Date(committedAt).toISOString()}; ${rerun} on the current commit`,
    );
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

  scope = readScope();
  const onDisk = specFilesOnDisk();
  if (onDisk === null) {
    fail(`tests/e2e is missing; ${rerun}`);
  } else {
    const required = scope !== null && scope.full === false ? scope.specs : onDisk;
    const recorded = new Map();
    for (const spec of data.specs) {
      if (spec === null || typeof spec !== "object" || typeof spec.file !== "string" || spec.file === "") {
        fail(`${resultFile} has a spec entry with no file; ${rerun}`);
        continue;
      }
      recorded.set(spec.file, spec);
    }
    for (const spec of required) {
      const entry = recorded.get(spec);
      if (entry === undefined) {
        fail(`${spec} has no recorded test; ${rerun} so the run covers it`);
        continue;
      }
      if (typeof entry.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(entry.sha256)) {
        fail(`${resultFile} records no sha256 for ${spec}; ${rerun} so the file proves the spec bytes it ran`);
        continue;
      }
      const actual = specSha256(spec);
      if (entry.sha256 !== actual) {
        fail(
          `${spec} is ${entry.sha256.slice(0, 12)} in ${resultFile} but ${actual.slice(0, 12)} on disk; ${rerun} so the run covers the current spec`,
        );
      }
    }
    for (const spec of recorded.keys()) {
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
  `e2e results: ${data.tests.length} passed tests over ${data.specs.length} specs at ${data.commit.slice(0, 12)} (started ${data.startedAt})${
    scope !== null && scope.full === false ? `, scope ${scope.specs.length} spec(s)` : ""
  }`,
);
