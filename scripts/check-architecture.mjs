import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const modulesDir = path.join(root, "src", "modules");

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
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

function published(subpath) {
  return subpath === "public.ts" || subpath === "public" || subpath === "public.css";
}

function moduleTarget(file, spec) {
  const target = path.resolve(path.dirname(file), spec);
  const relToModules = path.relative(modulesDir, target).replaceAll("\\", "/");
  if (relToModules.startsWith("..")) return null;
  const [targetMod, ...rest] = relToModules.split("/");
  if (!targetMod) return null;
  return { targetMod, subpath: rest.join("/") };
}

const failures = [];
const moduleDirs = readdirSync(modulesDir).filter((entry) =>
  statSync(path.join(modulesDir, entry)).isDirectory(),
);
const moduleSet = new Set(moduleDirs);

const graph = new Map(moduleDirs.map((mod) => [mod, new Set()]));

for (const mod of moduleDirs) {
  const modRoot = path.join(modulesDir, mod);
  const edges = graph.get(mod);
  const sources = walkFiles(modRoot, (entry) => /\.(ts|tsx)$/.test(entry));
  for (const file of sources) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractRelativeImportSites(src)) {
      if (!spec.startsWith(".")) continue;
      const target = moduleTarget(file, spec);
      if (target === null || target.targetMod === mod) continue;
      if (!moduleSet.has(target.targetMod)) continue;
      edges.add(target.targetMod);
      if (!published(target.subpath)) {
        failures.push(
          `${rel}:${lineAt(src, index)}: imports "${target.targetMod}/${target.subpath}". Another module is reachable only through its public.ts, so export the type or helper there.`,
        );
      }
    }
  }

  for (const file of walkFiles(modRoot, (entry) => /\.(css|scss|sass)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractStylesheetImports(src)) {
      if (!spec.startsWith(".")) continue;
      const target = moduleTarget(file, spec);
      if (target === null || target.targetMod === mod) continue;
      if (target.subpath === "public.css" || target.subpath === "public") continue;
      failures.push(
        `${rel}:${lineAt(src, index)}: imports "${target.targetMod}/${target.subpath}", but another module's stylesheet may only be imported as "${target.targetMod}/public.css". Import the published surface or move the shared rules.`,
      );
    }
  }

  for (const file of sources) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractRelativeImportSites(src)) {
      if (!spec.startsWith(".")) continue;
      if (!/\.(css|scss|sass)(\?.*)?$/i.test(spec)) continue;
      if (path.basename(file) === "entry.tsx" && spec === "./public.css") continue;
      failures.push(
        `${rel}:${lineAt(src, index)}: imports stylesheet "${spec}". Only src/modules/${mod}/entry.tsx may import a stylesheet, and only as "./public.css". Move the rules into src/modules/${mod}/public.css and import it from entry.tsx.`,
      );
    }
  }
}

const color = new Map();
function dfs(mod, trail) {
  const state = color.get(mod) ?? 0;
  if (state === 1) {
    const start = trail.indexOf(mod);
    const cycle = [...trail.slice(start), mod].join(" -> ");
    failures.push(`Module dependency cycle detected: ${cycle}. Break the cycle so module imports form a DAG.`);
    return;
  }
  if (state === 2) return;
  color.set(mod, 1);
  for (const dep of graph.get(mod) ?? []) dfs(dep, [...trail, mod]);
  color.set(mod, 2);
}
for (const mod of graph.keys()) dfs(mod, []);

const testsDir = path.join(root, "tests");
if (statSync(testsDir, { throwIfNoEntry: false })) {
  for (const file of walkFiles(testsDir, (entry) => /\.(ts|tsx)$/.test(entry))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractRelativeImportSites(src)) {
      if (!spec.startsWith(".")) continue;
      const target = moduleTarget(file, spec);
      if (target === null) continue;
      if (published(target.subpath)) continue;
      failures.push(
        `${rel}:${lineAt(src, index)}: imports "${target.targetMod}/${target.subpath}"; tests import another module only as "src/modules/${target.targetMod}/public.ts".`,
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
  const stylesheet = path.join(modulesDir, mod, "public.css");
  if (!statSync(stylesheet, { throwIfNoEntry: false })) continue;
  const loader = mod === "platform" ? path.join(root, "app", "main.tsx") : path.join(modulesDir, mod, "entry.tsx");
  const expected = mod === "platform" ? "../src/modules/platform/public.css" : "./public.css";
  let loaded = false;
  try {
    const src = readFileSync(loader, "utf8");
    for (const { spec } of extractRelativeImportSites(src)) {
      if (spec !== expected) continue;
      loaded = true;
      break;
    }
  } catch {
    loaded = false;
  }
  if (!loaded) {
    const importer = mod === "platform" ? "app/main.tsx" : `src/modules/${mod}/entry.tsx`;
    failures.push(
      `src/modules/${mod}/public.css exists but ${importer} does not import "${expected}". Import it from ${importer} so the published stylesheet loads once.`,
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
        `${rel}:${lineAt(clean, match.index)}: writes a screenshot to a fixed .audit/ path, so the next run overwrites it. Write it under test.info().outputDir; Playwright already writes screenshots there in CI.`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error("Architecture check failed:\n" + failures.map((f) => `- ${f}`).join("\n"));
  process.exit(1);
}

const edgeCount = [...graph.values()].reduce((sum, edges) => sum + edges.size, 0);
console.log(`Architecture OK: ${moduleDirs.length} modules form an acyclic DAG over ${edgeCount} import edges.`);
