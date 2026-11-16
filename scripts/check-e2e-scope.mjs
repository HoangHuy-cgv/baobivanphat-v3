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
// screen file may only be pulled in from outside by the module's route page rendering it. Every
// other external consumer makes the file shared and needs an exact row that covers that consumer.
const screenDir = /^(src\/modules\/[^/]+\/views\/[^/]+\/)/;
const sourceExtensions = [".ts", ".tsx"];

function isFile(relative) {
  return statSync(path.join(root, relative), { throwIfNoEntry: false })?.isFile() ?? false;
}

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

function parseImports(source) {
  const imports = [];
  const add = (specifier, names) => imports.push({ specifier, names });
  for (const match of source.matchAll(/\bimport\s+(?:type\s+)?([A-Za-z_$*{][^;]*?)\s+from\s*["']([^"']+)["']/g)) {
    const clause = match[1].trim();
    const names = new Set();
    if (clause.startsWith("{")) {
      for (const part of clause.slice(1, -1).split(",")) {
        const local = part.trim().split(/\s+as\s+/).pop()?.trim();
        if (local) names.add(local);
      }
    } else if (clause.startsWith("*")) {
      const local = /\bas\s+([A-Za-z_$][\w$]*)/.exec(clause)?.[1];
      if (local) names.add(local);
    } else {
      const [defaultName, ...rest] = clause.split(",");
      if (defaultName?.trim()) names.add(defaultName.trim());
      const braces = /\{([\s\S]*)\}/.exec(rest.join(","));
      if (braces) {
        for (const part of braces[1].split(",")) {
          const local = part.trim().split(/\s+as\s+/).pop()?.trim();
          if (local) names.add(local);
        }
      }
    }
    add(match[2], names);
  }
  for (const match of source.matchAll(/\bimport\s*["']([^"']+)["']/g)) add(match[1], new Set());
  for (const match of source.matchAll(/\bexport\s+(?:type\s+)?(?:\*|\{([^}]*)\})\s+from\s*["']([^"']+)["']/g)) {
    const names = new Set();
    if (match[1]) {
      for (const part of match[1].split(",")) {
        const local = part.trim().split(/\s+as\s+/).pop()?.trim();
        if (local) names.add(local);
      }
    }
    add(match[2], names);
  }
  for (const match of source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) add(match[1], new Set());
  return imports;
}

function resolveRelative(importer, specifier) {
  if (!specifier.startsWith(".")) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(importer), specifier));
  const candidates = [base];
  if (path.posix.extname(base) === "") {
    for (const extension of sourceExtensions) candidates.push(base + extension);
  }
  for (const extension of sourceExtensions) candidates.push(`${base}/index${extension}`);
  return candidates.find((candidate) => isFile(candidate)) ?? null;
}

const files = ["src", "app", "api"].flatMap(sourceFiles);
const sources = new Map(files.map((file) => [file, readFileSync(path.join(root, file), "utf8")]));
const edges = new Map(
  files.map((file) => [
    file,
    parseImports(sources.get(file)).flatMap(({ specifier, names }) => {
      const target = resolveRelative(file, specifier);
      return target && sourceExtensions.includes(path.posix.extname(target)) ? [{ target, names }] : [];
    }),
  ]),
);

const moduleDirs = isDir("src/modules") ? readdirSync(path.join(root, "src/modules")) : [];

function routePages() {
  const pages = new Map();
  for (const module of moduleDirs) {
    const entry = `src/modules/${module}/entry.tsx`;
    if (!isFile(entry)) continue;
    const source = sources.get(entry) ?? "";
    const imports = parseImports(source);
    const set = new Set();
    for (const match of source.matchAll(/Component:\s*([A-Za-z_$][\w$]*)/g)) {
      for (const { specifier, names } of imports) {
        if (!names.has(match[1])) continue;
        const target = resolveRelative(entry, specifier);
        if (target && path.posix.dirname(target) === `src/modules/${module}/views`) set.add(target);
      }
    }
    pages.set(module, set);
  }
  return pages;
}

const pagesByModule = routePages();

function rendered(source, names) {
  return [...names].some((name) => new RegExp(`<${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[\\s/>])`).test(source));
}

function screenReach(start, directory) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    const file = queue.pop();
    for (const { target } of edges.get(file) ?? []) {
      if (!target.startsWith(directory) || seen.has(target)) continue;
      seen.add(target);
      queue.push(target);
    }
  }
  return seen;
}

const sharedFiles = new Map();
for (const module of moduleDirs) {
  const views = `src/modules/${module}/views/`;
  if (!isDir(views)) continue;
  const routePagesForModule = pagesByModule.get(module) ?? new Set();
  for (const screen of readdirSync(path.join(root, views))) {
    const directory = `${views}${screen}/`;
    if (!isDir(directory)) continue;
    const hasRoutedNames = isFile(`${directory}Page.tsx`) || isFile(`${directory}Toolbar.tsx`);
    for (const importer of files) {
      if (importer.startsWith(directory)) continue;
      const source = routePagesForModule.has(importer) ? sources.get(importer) : null;
      for (const { target, names } of edges.get(importer)) {
        if (!target.startsWith(directory)) continue;
        const routedName = path.posix.basename(target);
        const composition =
          source !== null &&
          (!hasRoutedNames || routedName === "Page.tsx" || routedName === "Toolbar.tsx") &&
          rendered(source, names);
        if (composition) continue;
        for (const file of screenReach(target, directory)) {
          if (!sharedFiles.has(file)) sharedFiles.set(file, new Set());
          sharedFiles.get(file).add(importer);
        }
      }
    }
  }
}

const requiredByFile = new Map();
for (const [file, consumers] of sharedFiles) {
  let full = false;
  const specs = new Set();
  for (const consumer of consumers) {
    const screen = screenDir.exec(consumer)?.[1];
    const row = screen ? rowsByPath.get(screen) : null;
    if (!screen || !row || row.mode === "full") {
      full = true;
      break;
    }
    for (const spec of row.specs) specs.add(spec);
  }
  requiredByFile.set(file, full ? { mode: "full", specs: [] } : { mode: "specs", specs: [...specs] });
}

for (const [file, required] of requiredByFile) {
  const consumers = [...sharedFiles.get(file)];
  const row = rowsByPath.get(file);
  if (!row) {
    const needed = required.mode === "full" ? "the full suite" : required.specs.join(", ") || "no specs";
    fail(`${consumers[0]}: imports ${file}; it is shared and needs its own row selecting ${needed}`);
    continue;
  }
  if (required.mode === "full" && row.mode !== "full") {
    const nonScreen = consumers.find((consumer) => !screenDir.test(consumer)) ?? consumers[0];
    fail(
      `${nonScreen}: imports ${file}; a consumer outside a screen directory makes it shared, so its row must be FULL, not ${row.specs.join(", ") || "none"}`,
    );
    continue;
  }
  if (required.mode === "specs" && row.mode !== "full") {
    for (const consumer of consumers) {
      const screen = screenDir.exec(consumer)?.[1];
      const consumerRow = screen ? rowsByPath.get(screen) : null;
      for (const spec of consumerRow?.specs ?? []) {
        if (required.specs.includes(spec) && !row.specs.includes(spec)) {
          fail(`${consumer}: imports ${file}; its exact row drops ${spec}`);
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
