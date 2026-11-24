import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const modulesDir = path.join(root, "src", "modules");

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

async function loadManifest(moduleDir) {
  const manifestPath = path.join(modulesDir, moduleDir, "manifest.ts");
  try {
    statSync(manifestPath);
  } catch {
    return null;
  }
  const mod = await import(pathToFileURL(manifestPath).href);
  const manifest = mod?.manifest;
  if (
    !manifest ||
    typeof manifest !== "object" ||
    typeof manifest.name !== "string" ||
    !Array.isArray(manifest.depends) ||
    !Array.isArray(manifest.ownedTables)
  ) {
    return null;
  }
  return {
    name: manifest.name,
    depends: manifest.depends.map(String),
    ownedTables: manifest.ownedTables.map(String),
    manifestPath,
  };
}

function parseSchemaTables(moduleDir) {
  const schemaPath = path.join(modulesDir, moduleDir, "schema.ts");
  let src;
  try {
    src = readFileSync(schemaPath, "utf8");
  } catch {
    return [];
  }
  const clean = stripComments(src);
  return [...clean.matchAll(/\bsqliteTable\(\s*["']([^"']+)["']/g)].map((m) => m[1]);
}

function extractRelativeImportSites(src) {
  const clean = stripComments(src);
  const sites = new Map();
  const sideEffectRe = /(?:^|[\n;])\s*import\s*["']([^"']+)["']/g;
  for (const m of clean.matchAll(sideEffectRe)) {
    const at = m.index + m[0].lastIndexOf(m[1]);
    if (!sites.has(m[1])) sites.set(m[1], at);
  }
  const staticRe = /(?:^|[\n;])\s*(?:import|export)\s+(?:type\s+)?[^;]*?\bfrom\s*["']([^"']+)["']/g;
  for (const m of clean.matchAll(staticRe)) {
    const at = m.index + m[0].lastIndexOf(m[1]);
    if (!sites.has(m[1])) sites.set(m[1], at);
  }
  const dynRe = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
  for (const m of clean.matchAll(dynRe)) {
    const at = m.index + m[0].indexOf(m[1]);
    if (!sites.has(m[1])) sites.set(m[1], at);
  }
  return [...sites].map(([spec, index]) => ({ spec, index }));
}

function stripCssComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
}

function walkFiles(dir, test, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      walkFiles(full, test, out);
    } else if (test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function readSpecifier(src, start) {
  let at = start;
  while (at < src.length && /\s/.test(src[at])) at += 1;
  if (src.startsWith("url(", at)) {
    at += "url(".length;
    while (at < src.length && /\s/.test(src[at])) at += 1;
  }
  const quote = src[at];
  if (quote === '"' || quote === "'") {
    const close = src.indexOf(quote, at + 1);
    if (close < 0) return null;
    return { spec: src.slice(at + 1, close), index: at + 1 };
  }
  let end = at;
  while (end < src.length && !/[\s;{}()]/.test(src[end])) end += 1;
  if (end === at) return null;
  return { spec: src.slice(at, end), index: at };
}

function extractStylesheetImports(src) {
  const clean = stripCssComments(src);
  const found = [];
  for (const match of clean.matchAll(/@(?:import|use|forward)\b/g)) {
    const specifier = readSpecifier(clean, match.index + match[0].length);
    if (specifier) found.push(specifier);
  }
  return found;
}

function lineAt(src, index) {
  return src.slice(0, index).split("\n").length;
}

const failures = [];
const moduleDirs = readdirSync(modulesDir).filter((entry) =>
  statSync(path.join(modulesDir, entry)).isDirectory(),
);

const manifests = new Map();
const ownerByTable = new Map();

for (const dir of moduleDirs) {
  const parsed = await loadManifest(dir);
  if (!parsed) {
    failures.push(`src/modules/${dir}/manifest.ts: missing or invalid manifest export.`);
    continue;
  }
  if (parsed.name !== dir) {
    failures.push(`src/modules/${dir}/manifest.ts: name "${parsed.name}" does not match folder "${dir}".`);
  }
  manifests.set(dir, parsed);
  for (const table of parsed.ownedTables) {
    const prior = ownerByTable.get(table);
    if (prior) {
      failures.push(
        `src/modules/${dir}/manifest.ts: table "${table}" is already owned by "${prior}". Pick one writer.`,
      );
    } else {
      ownerByTable.set(table, dir);
    }
  }
  const schemaTables = parseSchemaTables(dir);
  for (const table of schemaTables) {
    if (!parsed.ownedTables.includes(table)) {
      failures.push(
        `src/modules/${dir}/schema.ts: table "${table}" is missing from src/modules/${dir}/manifest.ts ownedTables.`,
      );
    }
  }
  for (const table of parsed.ownedTables) {
    if (!schemaTables.includes(table)) {
      failures.push(
        `src/modules/${dir}/manifest.ts: ownedTable "${table}" does not exist in src/modules/${dir}/schema.ts.`,
      );
    }
  }
}

for (const [mod, info] of manifests) {
  for (const dep of info.depends) {
    if (!manifests.has(dep)) {
      failures.push(`src/modules/${mod}/manifest.ts: depends references unknown module "${dep}".`);
    }
    if (dep === mod) {
      failures.push(`src/modules/${mod}/manifest.ts: module cannot depend on itself.`);
    }
  }
}

const color = new Map();
function dfs(mod, trail) {
  const state = color.get(mod) ?? 0;
  if (state === 1) {
    const start = trail.indexOf(mod);
    const cycle = [...trail.slice(start), mod].join(" -> ");
    failures.push(`Module dependency cycle detected: ${cycle}. Break the cycle so manifest depends form a DAG.`);
    return;
  }
  if (state === 2) return;
  color.set(mod, 1);
  const info = manifests.get(mod);
  if (info) {
    for (const dep of info.depends) dfs(dep, [...trail, mod]);
  }
  color.set(mod, 2);
}
for (const mod of manifests.keys()) dfs(mod, []);

const tableNames = [...ownerByTable.keys()];
const sqlTableRe =
  tableNames.length === 0
    ? null
    : new RegExp(`\\b(?:from|join|into|update)\\s+(?:"(${tableNames.join("|")})"|(${tableNames.join("|")}))\\b`, "gi");

for (const mod of manifests.keys()) {
  const modRoot = path.join(modulesDir, mod);
  const allowedDeps = new Set(manifests.get(mod).depends);
  const importedModules = new Set();
  for (const file of walkFiles(modRoot, (entry) => /\.(ts|tsx)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec } of extractRelativeImportSites(src)) {
      if (!spec.startsWith(".")) continue;
      const target = path.resolve(path.dirname(file), spec);
      const relToModules = path.relative(modulesDir, target).replaceAll("\\", "/");
      if (relToModules.startsWith("..")) continue;
      const targetMod = relToModules.split("/")[0];
      if (!targetMod || targetMod === mod) continue;
      importedModules.add(targetMod);
      if (!allowedDeps.has(targetMod)) {
        failures.push(
          `${rel}: imports "${targetMod}" (${spec}), which is not listed in src/modules/${mod}/manifest.ts depends. Fix the module boundary or declare the acyclic edge.`,
        );
      }
    }

    const isTest = /\.test\.(ts|tsx)$/.test(file);
    const isSchema = path.basename(file) === "schema.ts";
    if (!isTest && !isSchema && sqlTableRe) {
      const clean = stripComments(src);
      for (const match of clean.matchAll(sqlTableRe)) {
        const tbl = (match[1] ?? match[2] ?? "").toLowerCase();
        const owner = ownerByTable.get(tbl);
        if (owner && owner !== mod) {
          failures.push(
            `${rel}: references SQL table "${tbl}" owned by "${owner}" outside its module. Call "${owner}/public.ts" instead.`,
          );
        }
      }
    }
  }
  for (const file of walkFiles(modRoot, (entry) => /\.(css|scss|sass)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractStylesheetImports(src)) {
      if (!spec.startsWith(".")) continue;
      const target = path.resolve(path.dirname(file), spec);
      const relToModules = path.relative(modulesDir, target).replaceAll("\\", "/");
      if (relToModules.startsWith("..")) continue;
      const targetMod = relToModules.split("/")[0];
      if (!targetMod || targetMod === mod) continue;
      importedModules.add(targetMod);
      if (relToModules === `${targetMod}/public.css` || relToModules === `${targetMod}/public`) continue;
      const line = lineAt(src, index);
      failures.push(
        `${rel}:${line}: imports "${relToModules}", but another module's stylesheet may only be imported as "${targetMod}/public.css". Import the published surface or move the shared rules.`,
      );
    }
  }
  for (const file of walkFiles(modRoot, (entry) => /\.(ts|tsx)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractRelativeImportSites(src)) {
      if (!spec.startsWith(".")) continue;
      if (!/\.(css|scss|sass)(\?.*)?$/i.test(spec)) continue;
      const line = lineAt(src, index);
      if (path.basename(file) === "entry.tsx" && spec === "./public.css") continue;
      failures.push(
        `${rel}:${line}: imports stylesheet "${spec}". Only src/modules/${mod}/entry.tsx may import a stylesheet, and only as "./public.css". Move the rules into src/modules/${mod}/public.css and import it from entry.tsx.`,
      );
    }
  }
  for (const dep of allowedDeps) {
    if (importedModules.has(dep)) continue;
    failures.push(
      `src/modules/${mod}/manifest.ts: depends lists "${dep}", but no file under src/modules/${mod} imports it. Delete the stale edge.`,
    );
  }
}

const testsDir = path.join(root, "tests");
if (statSync(testsDir, { throwIfNoEntry: false })) {
  for (const file of walkFiles(testsDir, (entry) => /\.(ts|tsx)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractRelativeImportSites(src)) {
      if (!spec.startsWith(".")) continue;
      const target = path.resolve(path.dirname(file), spec);
      const relToModules = path.relative(modulesDir, target).replaceAll("\\", "/");
      if (relToModules.startsWith("..")) continue;
      const targetMod = relToModules.split("/")[0];
      if (!targetMod) continue;
      const subpath = relToModules.slice(targetMod.length + 1);
      if (subpath === "public.ts" || subpath === "public" || subpath === "public.css") continue;
      failures.push(
        `${rel}:${lineAt(src, index)}: imports "${relToModules}"; tests import another module only as "src/modules/${targetMod}/public.ts".`,
      );
    }
  }
}

const rootEntryFiles = ["api/index.ts", "app/main.tsx"];
const rootModulePublicSurface = new Set([
  "src/modules/platform/public.ts",
  "src/modules/platform/public.css",
]);
for (const rel of rootEntryFiles) {
  const file = path.join(root, rel);
  if (!statSync(file, { throwIfNoEntry: false })) continue;
  const src = readFileSync(file, "utf8");
  if (!src.includes("import.meta.glob")) {
    failures.push(
      `${rel}: does not discover modules with import.meta.glob. A root file globs the module entries instead of listing them.`,
    );
  }
  for (const { spec, index } of extractRelativeImportSites(src)) {
    if (!spec.startsWith(".")) continue;
    const target = path.resolve(path.dirname(file), spec);
    const relToRoot = path.relative(root, target).replaceAll("\\", "/");
    if (!relToRoot.startsWith("src/modules/")) continue;
    if (rootModulePublicSurface.has(relToRoot)) continue;
    failures.push(
      `${rel}:${lineAt(src, index)}: registers module "${relToRoot}" from a root file. Discover modules with import.meta.glob and reach another module only through its public.ts.`,
    );
  }
}

for (const mod of moduleDirs) {
  const published = path.join(modulesDir, mod, "public.css");
  if (!statSync(published, { throwIfNoEntry: false })) continue;
  if (mod === "platform") {
    const mainPath = path.join(root, "app", "main.tsx");
    let loaded = false;
    try {
      const src = readFileSync(mainPath, "utf8");
      for (const { spec } of extractRelativeImportSites(src)) {
        if (!spec.startsWith(".")) continue;
        const target = path.resolve(path.dirname(mainPath), spec);
        const relToModules = path.relative(modulesDir, target).replaceAll("\\", "/");
        if (relToModules === "platform/public.css" || relToModules === "platform/public") {
          loaded = true;
          break;
        }
      }
    } catch {
      loaded = false;
    }
    if (!loaded) {
      failures.push(
        `src/modules/platform/public.css exists but app/main.tsx does not import it. Import "../src/modules/platform/public.css" from app/main.tsx so the published stylesheet loads once.`,
      );
    }
    continue;
  }
  const entryPath = path.join(modulesDir, mod, "entry.tsx");
  let loaded = false;
  try {
    const src = readFileSync(entryPath, "utf8");
    for (const { spec } of extractRelativeImportSites(src)) {
      if (spec === "./public.css" || spec === "./public") {
        loaded = true;
        break;
      }
    }
  } catch {
    loaded = false;
  }
  if (!loaded) {
    failures.push(
      `src/modules/${mod}/public.css exists but src/modules/${mod}/entry.tsx does not import "./public.css". Import "./public.css" from src/modules/${mod}/entry.tsx so the published stylesheet loads once.`,
    );
  }
}

const gitignorePath = path.join(root, ".gitignore");
if (statSync(gitignorePath, { throwIfNoEntry: false })) {
  const gitignore = readFileSync(gitignorePath, "utf8");
  const ignoresCloudflare = gitignore
    .split(/\r?\n/)
    .some((line) => /^\.cloudflare\/?$/.test(line.trim()));
  if (!ignoresCloudflare) {
    failures.push(
      ".gitignore: does not ignore .cloudflare/. The Miniflare state, e2e state, and generated types inside the checkout stay untracked.",
    );
  }
  const tracked = spawnSync("git", ["ls-files", "--", ".cloudflare"], { cwd: root, encoding: "utf8" });
  if (tracked.status === 0 && tracked.stdout.trim() !== "") {
    failures.push(
      `.cloudflare/: tracks "${tracked.stdout.trim().split("\n")[0]}". Host and toolchain state inside the checkout stays untracked.`,
    );
  }
}

const e2eDir = path.join(root, "tests", "e2e");
if (statSync(e2eDir, { throwIfNoEntry: false })) {
  for (const file of walkFiles(e2eDir, (entry) => /\.(ts|tsx)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const clean = stripComments(readFileSync(file, "utf8"));
    for (const match of clean.matchAll(/path:\s*["'`]\.audit\//g)) {
      failures.push(
        `${rel}:${lineAt(clean, match.index)}: writes a screenshot to a fixed .audit/ path, so the next run overwrites it. Write it under test.info().outputDir; tests/e2e/fixture.ts already captures every test's final screen.`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error("Architecture check failed:\n" + failures.map((f) => `- ${f}`).join("\n"));
  process.exit(1);
}

console.log(
  `Architecture OK: ${manifests.size} modules form an acyclic DAG covering ${ownerByTable.size} owned tables.`,
);
