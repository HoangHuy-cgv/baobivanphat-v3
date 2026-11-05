// Checks src/modules/AGENTS.md §3 (S1-S3, S5, F4): a manifest per module, another module only through its public.ts with `depends` declared, no dependency cycle, and no database access from views/.
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const modulesRoot = path.join(root, "src", "modules");
const scanRoots = ["app", "api", "src"];
const sourceExtensions = new Set([".ts", ".tsx"]);
const moduleManifestFields = ["name", "depends", "ownedTables", "docPath"];

const forbiddenInModel = ["react", "react-dom", "hono", "drizzle-orm", "better-auth", "cloudflare:workers"];
const forbiddenInViews = ["drizzle-orm", "cloudflare:workers"];

const violations = [];

function fail(file, line, rule, message) {
  violations.push({ file, line, rule, message });
}

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function relative(file) {
  return toPosix(path.relative(root, file));
}

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".cloudflare") continue;
      files.push(...(await walk(full)));
    } else if (sourceExtensions.has(path.extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

function importsOf(source) {
  const found = [];
  const patterns = [
    /(?:^|\n)\s*(?:import|export)\s+(?:[^"'()]*?\s+from\s+)?["']([^"']+)["']/g,
    /import\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const index = match.index ?? 0;
      const line = source.slice(0, index).split("\n").length;
      found.push({ specifier: match[1], line });
    }
  }
  return found;
}

function moduleOf(file) {
  const rel = path.relative(modulesRoot, file);
  if (rel.startsWith("..")) return null;
  const [name] = rel.split(path.sep);
  return name ?? null;
}

function segmentOf(file) {
  const moduleName = moduleOf(file);
  if (moduleName === null) return null;
  const rest = path.relative(path.join(modulesRoot, moduleName), file);
  const [first] = rest.split(path.sep);
  return first;
}

async function loadManifests(moduleNames) {
  const manifests = new Map();
  for (const name of moduleNames) {
    const file = path.join(modulesRoot, name, "manifest.ts");
    if (!existsSync(file)) {
      fail(relative(file), 0, "S1", `module directory "${name}" has no manifest.ts`);
      continue;
    }
    let loaded;
    try {
      loaded = await import(pathToFileURL(file).href);
    } catch (error) {
      fail(relative(file), 0, "S1", `manifest.ts must be data only, import failed: ${error.message}`);
      continue;
    }
    const manifest = loaded.manifest;
    if (!manifest || typeof manifest !== "object") {
      fail(relative(file), 0, "S1", "manifest.ts must export a const named manifest");
      continue;
    }
    for (const field of moduleManifestFields) {
      if (!(field in manifest)) fail(relative(file), 0, "S1", `manifest is missing the ${field} field`);
    }
    if (manifest.name !== name) {
      fail(relative(file), 0, "S1", `manifest.name "${manifest.name}" does not match directory "${name}"`);
    }
    if (!Array.isArray(manifest.depends)) {
      fail(relative(file), 0, "S2", "manifest.depends must be an array");
      manifest.depends = [];
    }
    manifests.set(name, manifest);
  }
  for (const [name, manifest] of manifests) {
    for (const dependency of manifest.depends) {
      if (!manifests.has(dependency)) {
        fail(relative(path.join(modulesRoot, name, "manifest.ts")), 0, "S2", `depends on unknown module "${dependency}"`);
      }
      if (dependency === name) {
        fail(relative(path.join(modulesRoot, name, "manifest.ts")), 0, "S5", "a module cannot depend on itself");
      }
    }
  }
  return manifests;
}

function reportCycles(manifests) {
  const state = new Map();
  const stack = [];
  function visit(name) {
    state.set(name, "visiting");
    stack.push(name);
    for (const dependency of manifests.get(name)?.depends ?? []) {
      if (!manifests.has(dependency)) continue;
      const seen = state.get(dependency);
      if (seen === "visiting") {
        const cycle = [...stack.slice(stack.indexOf(dependency)), dependency].join(" -> ");
        fail(relative(path.join(modulesRoot, name, "manifest.ts")), 0, "S5", `dependency cycle: ${cycle}`);
      } else if (seen === undefined) {
        visit(dependency);
      }
    }
    stack.pop();
    state.set(name, "done");
  }
  for (const name of manifests.keys()) if (!state.has(name)) visit(name);
}

const moduleNames = existsSync(modulesRoot)
  ? (await readdir(modulesRoot, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  : [];
const manifests = await loadManifests(moduleNames);
reportCycles(manifests);

const files = [];
for (const scanRoot of scanRoots) {
  const full = path.join(root, scanRoot);
  if (existsSync(full)) files.push(...(await walk(full)));
}

for (const file of files) {
  const source = await readFile(file, "utf8");
  const importerModule = moduleOf(file);
  const importerSegment = segmentOf(file);
  for (const { specifier, line } of importsOf(source)) {
    if (specifier.startsWith(".")) {
      const target = path.resolve(path.dirname(file), specifier);
      const targetModule = moduleOf(target);
      if (targetModule !== null && targetModule !== importerModule) {
        const throughPublic = /\/public(\.ts)?$/.test(specifier.split("\\").join("/"));
        if (!throughPublic) {
          fail(relative(file), line, "S3", `imports "${specifier}" directly; another module is reachable only through its public.ts`);
        }
        if (importerModule !== null && !(manifests.get(importerModule)?.depends ?? []).includes(targetModule)) {
          fail(relative(file), line, "S2", `imports module "${targetModule}" without listing it in manifest.depends`);
        }
      }
      const touchesData = /\/(service|schema\.ts)|\/schema\//.test(specifier.split("\\").join("/"));
      if (importerSegment === "model" && (touchesData || /\/views\//.test(specifier))) {
        fail(relative(file), line, "S1", `model/ imports "${specifier}"; model is pure TypeScript`);
      }
      if (importerSegment === "model" && targetModule !== null && targetModule !== importerModule) {
        fail(relative(file), line, "S1", `model/ imports another module ("${specifier}"); model imports no module`);
      }
      if (importerSegment === "views" && touchesData) {
        fail(relative(file), line, "F4", `views/ imports "${specifier}"; views read no database`);
      }
    } else {
      const hitModel = importerSegment === "model" && forbiddenInModel.some((name) => specifier === name || specifier.startsWith(`${name}/`));
      if (hitModel) fail(relative(file), line, "S1", `model/ imports "${specifier}"; model imports no React, HTTP, or database`);
      const hitViews = importerSegment === "views" && forbiddenInViews.some((name) => specifier === name || specifier.startsWith(`${name}/`));
      if (hitViews) fail(relative(file), line, "F4", `views/ imports "${specifier}"; views read no database`);
      const hitNode = specifier.startsWith("node:") && (importerSegment === "model" || importerSegment === "views");
      if (hitNode) {
        fail(relative(file), line, importerSegment === "model" ? "S1" : "F4", `${importerSegment}/ imports "${specifier}"; this code runs in the browser, so it imports no Node builtin`);
      }
    }
  }
}

if (violations.length > 0) {
  console.error(`import boundary: ${violations.length} violation(s)`);
  for (const violation of violations) {
    console.error(`  ${violation.file}:${violation.line}  ${violation.rule}  ${violation.message}`);
  }
  process.exit(1);
}

const edgeCount = [...manifests.values()].reduce((total, manifest) => total + manifest.depends.length, 0);
console.log(`import boundary ok: ${files.length} files, ${manifests.size} modules, ${edgeCount} declared edges`);
