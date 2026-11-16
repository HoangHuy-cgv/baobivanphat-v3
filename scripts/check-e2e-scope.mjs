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
const featureSpecCache = new Map();
const specsByFeature = new Map();

function specsNamedByFeature(feature) {
  if (!featureSpecCache.has(feature)) {
    const text = readFileSync(path.join(root, "docs/features", feature), "utf8");
    featureSpecCache.set(feature, new Set([...text.matchAll(/([\w.-]+\.spec\.ts)/g)].map((match) => match[1])));
  }
  return featureSpecCache.get(feature);
}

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
    const named = specsNamedByFeature(row.feature);
    for (const spec of row.specs) {
      if (!named.has(spec)) {
        fail(`${row.path}: spec ${spec} is not named by docs/features/${row.feature}`);
      }
    }
    if (!specsByFeature.has(row.feature)) specsByFeature.set(row.feature, new Set());
    for (const spec of row.specs) specsByFeature.get(row.feature).add(spec);
  }
}

for (const [feature, listed] of specsByFeature) {
  for (const spec of specsNamedByFeature(feature)) {
    if (!listed.has(spec)) {
      fail(`docs/features/${feature}: spec ${spec} is named by the feature file but no screen row lists it`);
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

// #screen-isolation: docs/tech/e2e-scope.tsv narrows a change inside one screen directory, so a
// screen that imports another one must not lose specs when the imported directory changes. The
// module's views/ root composes screens and is safe: a change there matches the module row.
const screenDir = /^(src\/modules\/[^/]+\/views\/[^/]+\/)/;
const sourceExtensions = [".ts", ".tsx"];

function sourceFiles(directory) {
  const full = path.join(root, directory);
  if (!statSync(full, { throwIfNoEntry: false })?.isDirectory()) return [];
  return readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const child = `${directory}/${entry.name}`;
    return entry.isDirectory()
      ? sourceFiles(child)
      : entry.isFile() && sourceExtensions.includes(path.extname(entry.name))
        ? [child]
        : [];
  });
}

function importSpecifiers(source) {
  const specifiers = new Set();
  const patterns = [
    /\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) specifiers.add(match[1]);
  }
  return [...specifiers];
}

function resolveRelative(importer, specifier) {
  if (!specifier.startsWith(".")) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(importer), specifier));
  const candidates = [base];
  if (path.posix.extname(base) === "") {
    for (const extension of sourceExtensions) candidates.push(base + extension);
  }
  for (const extension of sourceExtensions) candidates.push(`${base}/index${extension}`);
  return candidates.find((candidate) => statSync(path.join(root, candidate), { throwIfNoEntry: false })?.isFile()) ?? null;
}

for (const directory of ["src", "app", "api"]) {
  for (const importer of sourceFiles(directory)) {
    const importerScreen = screenDir.exec(importer)?.[1];
    if (!importerScreen) continue;
    for (const specifier of importSpecifiers(readFileSync(path.join(root, importer), "utf8"))) {
      const imported = resolveRelative(importer, specifier);
      if (!imported) continue;
      const importedScreen = screenDir.exec(imported)?.[1];
      if (importedScreen && importedScreen !== importerScreen) {
        const importedRow = rowsByPath.get(importedScreen);
        const importerRow = rowsByPath.get(importerScreen);
        if (!importedRow || !importerRow) continue;
        const uncovered = importerRow.specs.filter((spec) => !importedRow.specs.includes(spec));
        if (importedRow.mode !== "full" && uncovered.length > 0) {
          fail(
            `${importer}: imports ${imported}; ${importedScreen} selects ${importedRow.specs.join(", ") || "no specs"}, so it would not run ${uncovered.join(", ")} for ${importerScreen}`,
          );
        }
      }
    }
  }
}

if (failures.length > 0) {
  console.error(`e2e scope: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`e2e scope: ${rows.length} rows cover ${specs.length} specs over ${rows.filter((row) => screenPattern.test(row.path)).length} screens`);
