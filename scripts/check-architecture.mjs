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

function extractRelativeImports(src) {
  const clean = stripComments(src);
  const specs = new Set();
  const staticRe = /(?:^|[\n;])\s*(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\bfrom\s+)?["']([^"']+)["']/g;
  for (const m of clean.matchAll(staticRe)) specs.add(m[1]);
  const dynRe = /\bimport\(\s*["']([^"']+)["']\s*\)/g;
  for (const m of clean.matchAll(dynRe)) specs.add(m[1]);
  return [...specs];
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

function extractCssImports(src) {
  const clean = stripCssComments(src);
  return [...clean.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/g)].map((match) => ({
    spec: match[1],
    index: match.index,
  }));
}

function lineAt(src, index) {
  return src.slice(0, index).split("\n").length;
}

function rootBlocks(src) {
  const blocks = [];
  for (const match of src.matchAll(/:root\b[^{}]*\{/g)) {
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let end = bodyStart;
    while (end < src.length && depth > 0) {
      if (src[end] === "{") depth += 1;
      else if (src[end] === "}") depth -= 1;
      end += 1;
    }
    blocks.push({ bodyStart, body: src.slice(bodyStart, Math.max(bodyStart, end - 1)) });
  }
  return blocks;
}

const failures = [];
const moduleDirs = readdirSync(modulesDir).filter((entry) =>
  statSync(path.join(modulesDir, entry)).isDirectory(),
);

const manifests = new Map();
const ownerByTable = new Map();

// #manifest-owned-tables: validate every module manifest and table ownership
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

// #manifest-dag: enforce unknown-dep guard and acyclic module graph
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

const color = new Map(); // 0=unvisited, 1=visiting, 2=done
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

// #manifest-depends & #owned-tables: imports match manifest.depends and non-owners never touch ownedTables in SQL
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
    for (const spec of extractRelativeImports(src)) {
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
  // #public.css-surface: a stylesheet reaches another module only through <module>/public.css
  for (const file of walkFiles(modRoot, (entry) => entry.endsWith(".css"))) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    const src = readFileSync(file, "utf8");
    for (const { spec, index } of extractCssImports(src)) {
      if (!spec.startsWith(".")) continue;
      const target = path.resolve(path.dirname(file), spec);
      const relToModules = path.relative(modulesDir, target).replaceAll("\\", "/");
      if (relToModules.startsWith("..")) continue;
      const targetMod = relToModules.split("/")[0];
      if (!targetMod || targetMod === mod) continue;
      importedModules.add(targetMod);
      if (relToModules === `${targetMod}/public.css`) continue;
      const line = src.slice(0, index).split("\n").length;
      failures.push(
        `${rel}:${line}: imports "${relToModules}", but another module's stylesheet may only be imported as "${targetMod}/public.css". Import the published surface or move the shared rules.`,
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

// #design-tokens: only platform/public.css declares :root custom properties
const tokenOwner = "src/modules/platform/public.css";
for (const file of walkFiles(modulesDir, (entry) => /\.(css|scss|sass)$/.test(entry))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (rel === tokenOwner) continue;
  const src = stripCssComments(readFileSync(file, "utf8"));
  for (const { bodyStart, body } of rootBlocks(src)) {
    for (const decl of body.matchAll(/(--[\w-]+)\s*:/g)) {
      const token = decl[1];
      failures.push(
        `${rel}:${lineAt(src, bodyStart + decl.index)}: declares design token "${token}" in :root. Design tokens live in ${tokenOwner}; import that file and use var(${token}).`,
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
