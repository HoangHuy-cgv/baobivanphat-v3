import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { closure, e2eSpecFiles, scopeRows } from "./e2e-scope.mjs";

// #e2e-scope: docs/tech/e2e-scope.tsv must cover every screen and module, and every module row must equal its computed closure.
const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const failures = [];
const fail = (message) => failures.push(message);

function exists(relative) {
  return Boolean(statSync(path.join(root, relative), { throwIfNoEntry: false }));
}

function isDir(relative) {
  return statSync(path.join(root, relative), { throwIfNoEntry: false })?.isDirectory() ?? false;
}

let rows = [];
try {
  rows = scopeRows(root);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

const rowsByPath = new Map(rows.map((row) => [row.path, row]));
const specs = e2eSpecFiles(root);
const claimed = new Set();
const screenPattern = /^src\/modules\/[^/]+\/views\/[^/]+\/$/;

for (const row of rows) {
  if (!exists(row.path)) {
    fail(`${row.path}: row path does not exist`);
    continue;
  }
  for (const spec of row.specs) {
    if (!specs.includes(spec)) {
      fail(`${row.path}: spec tests/e2e/${spec} does not exist`);
      continue;
    }
    claimed.add(spec);
  }
  if (screenPattern.test(row.path)) {
    if (row.feature === "-") {
      fail(`${row.path}: a screen row needs its feature file`);
      continue;
    }
    const featureFile = path.join(root, "docs/features", row.feature);
    if (!statSync(featureFile, { throwIfNoEntry: false })) {
      fail(`${row.path}: feature docs/features/${row.feature} does not exist`);
      continue;
    }
    const feature = readFileSync(featureFile, "utf8");
    for (const spec of row.specs) {
      if (!feature.includes(spec)) {
        fail(`${row.path}: spec ${spec} is not named by docs/features/${row.feature}`);
      }
    }
  }
}

for (const spec of specs) {
  if (!claimed.has(spec)) fail(`tests/e2e/${spec}: no scope row names this spec`);
}

const modulesDir = path.join(root, "src/modules");
if (isDir("src/modules")) {
  for (const module of readdirSync(modulesDir)) {
    const modulePath = `src/modules/${module}/`;
    if (!isDir(modulePath)) continue;
    if (!statSync(path.join(modulesDir, module, "manifest.ts"), { throwIfNoEntry: false })) continue;
    const row = rowsByPath.get(modulePath);
    if (!row) {
      fail(`${modulePath}: module has no scope row`);
      continue;
    }
    let expected = [];
    try {
      expected = closure(module, root);
    } catch (error) {
      fail(`${modulePath}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    const actual = new Set(row.specs);
    for (const spec of expected) {
      if (!actual.has(spec)) fail(`${modulePath}: missing spec ${spec} from closure(${module})`);
    }
    for (const spec of actual) {
      if (!expected.includes(spec)) fail(`${modulePath}: extra spec ${spec} outside closure(${module})`);
    }
  }
}

if (isDir("src/modules")) {
  for (const module of readdirSync(modulesDir)) {
    const views = `src/modules/${module}/views/`;
    if (!isDir(views)) continue;
    for (const screen of readdirSync(path.join(root, views))) {
      const screenPath = `${views}${screen}/`;
      if (!isDir(screenPath)) continue;
      if (!rowsByPath.has(screenPath)) fail(`${screenPath}: screen has no scope row`);
    }
  }
}

if (failures.length > 0) {
  console.error(`e2e scope: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`e2e scope: ${rows.length} rows cover ${specs.length} specs over ${rows.filter((row) => screenPattern.test(row.path)).length} screens`);
