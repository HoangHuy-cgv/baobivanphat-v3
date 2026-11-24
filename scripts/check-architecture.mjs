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

// #manifest-owned-tables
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

// #manifest-dag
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

// #manifest-depends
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
  // #public.css-surface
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
  // #stylesheet-entry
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

// #design-tokens
const tokenOwner = "src/modules/platform/public.css";
const tokenDeclarationRe = /(?:^|[;{])\s*(--[\w-]+)\s*:/g;
for (const file of walkFiles(modulesDir, (entry) => /\.(css|scss|sass)$/.test(entry))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (rel === tokenOwner) continue;
  const src = stripCssComments(readFileSync(file, "utf8"));
  for (const decl of src.matchAll(tokenDeclarationRe)) {
    const token = decl[1];
    const line = lineAt(src, decl.index + decl[0].indexOf("--"));
    failures.push(
      `${rel}:${line}: declares design token "${token}". Design tokens live only in ${tokenOwner}; delete the declaration and read var(${token}) from that file.`,
    );
  }
}

// #drawer-chrome
const drawerChromeRe =
  /\.(drawer-backdrop|drawer-panel|drawer-header|drawer-header__close|drawer-footer|button--[\w-]+)(?![\w-])/g;
for (const file of walkFiles(modulesDir, (entry) => /\.(css|scss|sass)$/.test(entry))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (rel === tokenOwner) continue;
  const src = stripCssComments(readFileSync(file, "utf8"));
  for (const match of src.matchAll(drawerChromeRe)) {
    const selector = match[0];
    const line = lineAt(src, match.index);
    failures.push(
      `${rel}:${line}: styles drawer chrome "${selector}". Drawer shell, close, footer, and button tiers live only in ${tokenOwner}; delete the module override.`,
    );
  }
}

// #drawer-footer-hygiene
const drawerFooterOpenRe = /<div\b[^>]*\bdrawer-footer\b[^>]*>/g;
const drawerFooterCloseActionRe = /\blabelFor\(\s*["']action["']\s*,\s*["']close["']\s*\)/;
for (const file of walkFiles(modulesDir, (entry) => /\.tsx$/.test(entry))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  const src = readFileSync(file, "utf8");
  for (const match of src.matchAll(/Hủy bỏ/g)) {
    failures.push(
      `${rel}:${lineAt(src, match.index)}: uses "Hủy bỏ". Use labelFor("action", "cancel") ("Hủy") instead.`,
    );
  }
  for (const match of src.matchAll(/\bdrawer-footer--right\b/g)) {
    failures.push(
      `${rel}:${lineAt(src, match.index)}: uses dead class "drawer-footer--right". Use "drawer-footer"; ${tokenOwner} anchors primary actions right.`,
    );
  }
  for (const match of src.matchAll(drawerFooterOpenRe)) {
    const start = match.index;
    let depth = 0;
    let end = src.length;
    const tagRe = /<\/?div\b[^>]*>/g;
    tagRe.lastIndex = start;
    for (let tag = tagRe.exec(src); tag !== null; tag = tagRe.exec(src)) {
      if (tag[0].startsWith("</")) {
        depth -= 1;
        if (depth === 0) {
          end = tag.index + tag[0].length;
          break;
        }
      } else if (!tag[0].endsWith("/>")) {
        depth += 1;
      }
    }
    const block = src.slice(start, end);
    const bad = drawerFooterCloseActionRe.exec(block);
    if (bad) {
      failures.push(
        `${rel}:${lineAt(src, start + bad.index)}: renders action/close ("Đóng") inside .drawer-footer. Close drawers strictly via header × or backdrop; use labelFor("action", "cancel") for aborting an inline edit.`,
      );
    }
  }
}

// #short-name-view
const viewSource = (entry) => /\.(ts|tsx)$/.test(entry);
const printOrExportPath = (rel) => {
  const segments = rel.split("/");
  const marker = /^(?:[Pp]rint|[Ee]xport)(?:$|[-_.]|[A-Z])/;
  const stem = (segments.at(-1) ?? "").replace(/\.(?:ts|tsx)$/, "");
  return marker.test(stem) || marker.test(segments.at(-2) ?? "");
};
const fullNameChain = String.raw`[A-Za-z_$][\w$]*\s*!?\s*(?:\??\.\s*[A-Za-z_$][\w$]*\s*!?\s*)*`;
const fullNameChildRe = new RegExp(
  String.raw`\{\s*\(*\s*(${fullNameChain})\s*\)*\s*(?:\?\?\s*(?:"[^"]*"|'[^']*')\s*)?\}`,
  "g",
);
for (const file of walkFiles(modulesDir, viewSource)) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (!rel.includes("/views/") || rel.includes(".test.")) continue;
  if (printOrExportPath(rel)) continue;
  const src = readFileSync(file, "utf8");
  for (const match of src.matchAll(fullNameChildRe)) {
    const before = src.slice(0, match.index);
    if (/=\s*$/.test(before)) continue;
    const segments = match[1]
      .replaceAll("?.", ".")
      .replaceAll("!", "")
      .split(".")
      .map((part) => part.trim());
    if (segments.at(-1) !== "fullName") continue;
    if (!segments.slice(0, -1).some((part) => part === "product" || part === "partner")) continue;
    if (before.lastIndexOf("<details") > before.lastIndexOf("</details>")) continue;
    const expression = match[0].slice(1, -1).trim();
    failures.push(
      `${rel}:${lineAt(src, match.index)}: renders "${expression}". A view renders the short name; full_name is legal only in a print/export path or a read-only <details> toggle.`,
    );
  }
}

// #smart-date-view
const smartDateOwners = new Set([
  "src/modules/platform/views/date.ts",
  "src/modules/platform/views/SmartDate.tsx",
]);
const handFormattedDateRe =
  /\bnew Intl\.DateTimeFormat\b|\btoLocaleDateString\s*\(|\btoLocaleTimeString\s*\(|\bgetFullYear\s*\(|\bgetMonth\s*\(|\bgetDate\s*\(/g;
for (const file of walkFiles(modulesDir, viewSource)) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (!rel.includes("/views/") || rel.includes(".test.")) continue;
  if (smartDateOwners.has(rel)) continue;
  const src = readFileSync(file, "utf8");
  for (const match of src.matchAll(handFormattedDateRe)) {
    failures.push(
      `${rel}:${lineAt(src, match.index)}: formats a date itself with "${match[0].trim()}". Render dates through SmartDate or formatSmartDate from src/modules/platform/public.ts.`,
    );
  }
}

// #tests-public-surface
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

// #root-module-discovery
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

// #stylesheet-loaded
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

// #no-machine-code-view
const machineCodeExprRe =
  /(\?\.)\s*(?:code|quotationCode|convertedOrderCode)\b|\.(?:code|quotationCode|convertedOrderCode)\b|\b(?:quotationCode|convertedOrderCode)\b/;
const visibleJsxAttrs = new Set([
  "label",
  "title",
  "placeholder",
  "aria-label",
  "options",
  "summary",
  "caption",
  "description",
  "subtitle",
  "heading",
]);
const jsxPrevTokens = new Set([
  "",
  "(",
  "[",
  "{",
  ",",
  ";",
  ":",
  "?",
  "=",
  "=>",
  "&&",
  "||",
  "??",
  "+",
  "-",
  "return",
  "yield",
  "await",
  "else",
  "case",
  "default",
]);
const machineCodeExemptFiles = new Set([
  "src/modules/catalog/views/ActionStrip.tsx",
  "src/modules/catalog/views/product/BomPanel.tsx",
]);

function blankQuotedAndTemplateLiterals(exprText) {
  let out = "";
  let i = 0;
  const templateBraceDepths = [];
  let braceDepth = 0;
  while (i < exprText.length) {
    const ch = exprText[i];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      out += " ";
      i += 1;
      while (i < exprText.length) {
        if (exprText[i] === "\\") {
          out += "  ";
          i += 2;
          continue;
        }
        if (exprText[i] === quote) {
          out += " ";
          i += 1;
          break;
        }
        out += exprText[i] === "\n" ? "\n" : " ";
        i += 1;
      }
      continue;
    }
    if (ch === "`") {
      out += " ";
      i += 1;
      while (i < exprText.length) {
        if (exprText[i] === "\\") {
          out += "  ";
          i += 2;
          continue;
        }
        if (exprText[i] === "`") {
          out += " ";
          i += 1;
          break;
        }
        if (exprText[i] === "$" && exprText[i + 1] === "{") {
          out += "${";
          i += 2;
          templateBraceDepths.push(braceDepth);
          braceDepth += 1;
          break;
        }
        out += exprText[i] === "\n" ? "\n" : " ";
        i += 1;
      }
      continue;
    }
    if (ch === "{") {
      braceDepth += 1;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === "}") {
      braceDepth = Math.max(0, braceDepth - 1);
      if (
        templateBraceDepths.length > 0 &&
        templateBraceDepths[templateBraceDepths.length - 1] === braceDepth
      ) {
        templateBraceDepths.pop();
        out += "}";
        i += 1;
        while (i < exprText.length) {
          if (exprText[i] === "\\") {
            out += "  ";
            i += 2;
            continue;
          }
          if (exprText[i] === "`") {
            out += " ";
            i += 1;
            break;
          }
          if (exprText[i] === "$" && exprText[i + 1] === "{") {
            out += "${";
            i += 2;
            templateBraceDepths.push(braceDepth);
            braceDepth += 1;
            break;
          }
          out += exprText[i] === "\n" ? "\n" : " ";
          i += 1;
        }
        continue;
      }
      out += ch;
      i += 1;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function maskNestedRanges(src, start, end, ranges) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let out = "";
  let cursor = start;
  for (const [rStart, rEnd] of sorted) {
    if (rEnd <= cursor) continue;
    if (rStart > cursor) out += src.slice(cursor, Math.min(rStart, end));
    const sliceStart = Math.max(cursor, rStart);
    const sliceEnd = Math.min(rEnd, end);
    if (sliceEnd > sliceStart) {
      out += src.slice(sliceStart, sliceEnd).replace(/[^\n]/g, " ");
      cursor = sliceEnd;
    }
  }
  if (cursor < end) out += src.slice(cursor, end);
  return out;
}

function extractRenderedJsxExpressions(src) {
  const expressions = [];
  const stack = [{ kind: "js", braces: 0, prevTok: "" }];
  const len = src.length;
  let i = 0;

  function activeExprAncestor() {
    for (let k = stack.length - 1; k >= 0; k -= 1) {
      if (stack[k].kind === "expr") return stack[k];
    }
    return null;
  }

  function skipString(quote) {
    i += 1;
    while (i < len) {
      if (src[i] === "\\") {
        i += 2;
        continue;
      }
      if (src[i] === quote) {
        i += 1;
        break;
      }
      i += 1;
    }
  }

  function isJsxOpeningTag(pos, prevTok, inChildren) {
    if (!inChildren && !jsxPrevTokens.has(prevTok)) return false;
    if (src[pos + 1] === ">") return true;
    if (!/[A-Za-z_]/.test(src[pos + 1] ?? "")) return false;
    let p = pos + 2;
    while (p < len && /[A-Za-z0-9_.]/.test(src[p])) p += 1;
    while (p < len && /\s/.test(src[p])) p += 1;
    if (src[p] === ",") return false;
    if (src.slice(p, p + 7) === "extends" && !/[A-Za-z0-9_$]/.test(src[p + 7] ?? "")) {
      return false;
    }
    return true;
  }

  while (i < len) {
    const top = stack[stack.length - 1];
    const ch = src[i];

    if (top.kind === "template") {
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === "`") {
        stack.pop();
        const nextTop = stack[stack.length - 1];
        if (nextTop && nextTop.kind === "js") nextTop.prevTok = "`";
        i += 1;
        continue;
      }
      if (ch === "$" && src[i + 1] === "{") {
        stack.push({ kind: "js", braces: 0, prevTok: "{", fromTemplate: true });
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }

    if (top.kind === "jsx-tag") {
      if (/\s/.test(ch)) {
        i += 1;
        continue;
      }
      if (ch === "'" || ch === '"') {
        skipString(ch);
        top.expectValue = false;
        continue;
      }
      if (ch === "/" && src[i + 1] === ">") {
        const tagStart = top.tagStart;
        stack.pop();
        const ancestor = activeExprAncestor();
        if (ancestor) ancestor.maskRanges.push([tagStart, i + 2]);
        const nextTop = stack[stack.length - 1];
        if (nextTop && (nextTop.kind === "js" || nextTop.kind === "expr")) nextTop.prevTok = ">";
        i += 2;
        continue;
      }
      if (ch === ">") {
        top.kind = "jsx-children";
        i += 1;
        continue;
      }
      if (ch === "{") {
        const attrName = top.expectValue ? top.lastAttr : null;
        top.expectValue = false;
        stack.push({
          kind: "expr",
          exprKind: attrName ? "attr" : "spread",
          attrName,
          start: i,
          braces: 0,
          prevTok: "",
          maskRanges: [],
        });
        i += 1;
        continue;
      }
      if (ch === "=") {
        top.expectValue = true;
        i += 1;
        continue;
      }
      if (/[A-Za-z_:]/.test(ch)) {
        const start = i;
        i += 1;
        while (i < len && /[A-Za-z0-9_.:-]/.test(src[i])) i += 1;
        top.lastAttr = src.slice(start, i);
        top.expectValue = false;
        continue;
      }
      i += 1;
      continue;
    }

    if (top.kind === "jsx-children") {
      if (ch === "<") {
        if (src[i + 1] === "/") {
          const closeEnd = src.indexOf(">", i + 2);
          const endPos = closeEnd === -1 ? len : closeEnd + 1;
          const tagStart = top.tagStart;
          stack.pop();
          const ancestor = activeExprAncestor();
          if (ancestor) ancestor.maskRanges.push([tagStart, endPos]);
          const nextTop = stack[stack.length - 1];
          if (nextTop && (nextTop.kind === "js" || nextTop.kind === "expr")) nextTop.prevTok = ">";
          i = endPos;
          continue;
        }
        if (src[i + 1] === ">") {
          stack.push({ kind: "jsx-children", tagStart: i });
          i += 2;
          continue;
        }
        if (isJsxOpeningTag(i, "", true)) {
          stack.push({ kind: "jsx-tag", tagStart: i, lastAttr: null, expectValue: false });
          i += 1;
          continue;
        }
      }
      if (ch === "{") {
        stack.push({
          kind: "expr",
          exprKind: "child",
          attrName: null,
          start: i,
          braces: 0,
          prevTok: "",
          maskRanges: [],
        });
        i += 1;
        continue;
      }
      i += 1;
      continue;
    }

    if (ch === "'" || ch === '"') {
      skipString(ch);
      top.prevTok = '"';
      continue;
    }
    if (ch === "`") {
      stack.push({ kind: "template" });
      i += 1;
      continue;
    }
    if (ch === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i + 2);
      i = nl === -1 ? len : nl + 1;
      continue;
    }
    if (ch === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === "{") {
      top.braces += 1;
      top.prevTok = "{";
      i += 1;
      continue;
    }
    if (ch === "}") {
      if (top.braces > 0) {
        top.braces -= 1;
        top.prevTok = "}";
        i += 1;
        continue;
      }
      if (top.kind === "js" && top.fromTemplate) {
        stack.pop();
        i += 1;
        continue;
      }
      if (top.kind === "expr") {
        const closed = stack.pop();
        if (closed.exprKind === "child" || (closed.exprKind === "attr" && visibleJsxAttrs.has(closed.attrName))) {
          expressions.push({
            start: closed.start,
            text: maskNestedRanges(src, closed.start, i + 1, closed.maskRanges),
          });
        }
        i += 1;
        continue;
      }
      top.prevTok = "}";
      i += 1;
      continue;
    }
    if (ch === "<") {
      if (src[i + 1] === ">" && isJsxOpeningTag(i, top.prevTok, false)) {
        stack.push({ kind: "jsx-children", tagStart: i });
        i += 2;
        continue;
      }
      if (isJsxOpeningTag(i, top.prevTok, false)) {
        stack.push({ kind: "jsx-tag", tagStart: i, lastAttr: null, expectValue: false });
        i += 1;
        continue;
      }
      top.prevTok = "<";
      i += 1;
      continue;
    }
    if (ch === "=" && src[i + 1] === ">") {
      top.prevTok = "=>";
      i += 2;
      continue;
    }
    if ((ch === "&" && src[i + 1] === "&") || (ch === "|" && src[i + 1] === "|") || (ch === "?" && src[i + 1] === "?")) {
      top.prevTok = ch + ch;
      i += 2;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      i += 1;
      while (i < len && /[A-Za-z0-9_$]/.test(src[i])) i += 1;
      top.prevTok = src.slice(start, i);
      continue;
    }
    if (/[0-9]/.test(ch)) {
      while (i < len && /[0-9._eExXa-fA-F]/.test(src[i])) i += 1;
      top.prevTok = "0";
      continue;
    }
    top.prevTok = ch;
    i += 1;
  }

  return expressions;
}

for (const file of walkFiles(modulesDir, (entry) => entry.endsWith(".tsx"))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (!rel.includes("/views/") || rel.includes(".test.")) continue;
  if (printOrExportPath(rel)) continue;
  if (rel.startsWith("src/modules/catalog/views/print-tool/")) continue;
  if (machineCodeExemptFiles.has(rel)) continue;
  const src = readFileSync(file, "utf8");
  for (const expr of extractRenderedJsxExpressions(src)) {
    const cleaned = blankQuotedAndTemplateLiterals(expr.text);
    const hit = machineCodeExprRe.exec(cleaned);
    if (!hit) continue;
    const hitOffset = expr.start + hit.index;
    failures.push(
      `${rel}:${lineAt(src, hitOffset)}: renders machine code "${hit[0]}" in JSX. Render human names, dates, and amounts instead of .code, quotationCode, or convertedOrderCode.`,
    );
  }
}

// #no-stt-column
const sttHeaderRe = />\s*stt\s*</gi;
const sttLiteralRe = /(?:^|\s|\{|\[|,|:|\()\s*["'`]\s*stt\s*["'`]/i;
const sttRoots = [modulesDir];
const appDir = path.join(root, "app");
if (statSync(appDir, { throwIfNoEntry: false })?.isDirectory()) {
  sttRoots.push(appDir);
}
for (const scanRoot of sttRoots) {
  for (const file of walkFiles(scanRoot, viewSource)) {
    const rel = path.relative(root, file).replaceAll("\\", "/");
    if (rel.includes(".test.")) continue;
    const src = readFileSync(file, "utf8");
    for (const match of src.matchAll(sttHeaderRe)) {
      failures.push(
        `${rel}:${lineAt(src, match.index)}: renders an STT ordinal column header. Drop STT columns and derive row identity from natural fields.`,
      );
    }
    for (const match of src.matchAll(/<th\b[\s\S]*?<\/th>/g)) {
      const th = match[0];
      const closeTagIndex = th.indexOf(">");
      if (closeTagIndex < 0) continue;
      const inner = th.slice(closeTagIndex + 1, -5).trim();
      if (sttLiteralRe.test(inner)) {
        failures.push(
          `${rel}:${lineAt(src, match.index)}: renders an STT ordinal column header. Drop STT columns and derive row identity from natural fields.`,
        );
      }
    }
  }
}

// #drawer-bans
const drawerFileRe = /(?:Drawer[^/]*|OrderWorkspacePanel|OrderEdit|QuotationSpecCockpit)\.tsx$/;
const drawerTagOpenRe = /<Drawer\b[^>]*>/g;
const drawerBlockRe = /<\/?Drawer\b[^>]*>/g;
const drawerForbiddenTsxRe = /<h4\b|<section\b|\bdrawer-section\b/g;
const boxedClassTsxRe = /\b(?:sales-readonly-box|quote-boxed-row|quote-pricing-thumb-card)\b/g;
const bannedCssBoxRe = /\.(?:sales-readonly-box|quote-boxed-row|quote-pricing-thumb-card)(?![\w-])/g;
const cssRuleRe = /([^{}]+)\{([^{}]*)\}/g;
const allowedScrollShellRe = /^\s*\.(?:drawer-view__body|drawer-form__body|purchase-drawer-body)\s*$/;
const drawerScopedSelectorRe = /\b(?:drawer|sales-actions|quote-|order-)/;

for (const file of walkFiles(modulesDir, (entry) => entry.endsWith(".tsx"))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (!rel.includes("/views/") || rel.includes(".test.")) continue;
  const src = readFileSync(file, "utf8");
  for (const match of src.matchAll(boxedClassTsxRe)) {
    failures.push(
      `${rel}:${lineAt(src, match.index)}: uses banned boxed class "${match[0]}". Flatten drawer inputs to hairline borders.`,
    );
  }
  if (drawerFileRe.test(rel)) {
    for (const match of src.matchAll(drawerForbiddenTsxRe)) {
      failures.push(
        `${rel}:${lineAt(src, match.index)}: uses banned drawer markup "${match[0]}". Drawers cannot contain <h4>, <section>, or drawer-section.`,
      );
    }
    continue;
  }
  for (const match of src.matchAll(/\bdrawer-section\b/g)) {
    failures.push(
      `${rel}:${lineAt(src, match.index)}: uses banned class "drawer-section". Drawers cannot contain drawer-section.`,
    );
  }
  for (const match of src.matchAll(drawerTagOpenRe)) {
    if (match[0].endsWith("/>")) continue;
    const start = match.index;
    let depth = 0;
    let end = src.length;
    drawerBlockRe.lastIndex = start;
    for (let tag = drawerBlockRe.exec(src); tag !== null; tag = drawerBlockRe.exec(src)) {
      if (tag[0].startsWith("</")) {
        depth -= 1;
        if (depth === 0) {
          end = tag.index + tag[0].length;
          break;
        }
      } else if (!tag[0].endsWith("/>")) {
        depth += 1;
      }
    }
    const block = src.slice(start, end);
    for (const inner of block.matchAll(drawerForbiddenTsxRe)) {
      failures.push(
        `${rel}:${lineAt(src, start + inner.index)}: uses banned drawer markup "${inner[0]}" inside <Drawer>.`,
      );
    }
  }
}

for (const file of walkFiles(modulesDir, (entry) => /\.(css|scss|sass)$/.test(entry))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  const src = stripCssComments(readFileSync(file, "utf8"));
  for (const match of src.matchAll(bannedCssBoxRe)) {
    failures.push(
      `${rel}:${lineAt(src, match.index)}: declares banned boxed selector "${match[0]}". Flatten drawer inputs to hairline borders.`,
    );
  }
  for (const rule of src.matchAll(cssRuleRe)) {
    const selector = rule[1];
    const body = rule[2];
    const scrollHit = /\boverflow-y\s*:\s*auto\b/.exec(body);
    if (!scrollHit) continue;
    if (selector.split(",").every((part) => allowedScrollShellRe.test(part))) continue;
    if (drawerScopedSelectorRe.test(selector)) {
      failures.push(
        `${rel}:${lineAt(src, rule.index)}: adds nested drawer "overflow-y: auto" on "${selector.trim()}". Only outer drawer shell bodies scroll.`,
      );
    }
  }
}

// #one-list-table
const listTableOwner = "src/modules/platform/views/CatalogTable.tsx";
const listTableAllowed = new Map([["src/modules/inventory/views/StockCardDrawer.tsx", "drawer ledger, not a list screen"]]);
const listTableClassNameRe = /\bclassName\s*=\s*(?:"([^"]*)"|'([^']*)'|\{`([^`]*)`\})/;
for (const file of walkFiles(modulesDir, (entry) => entry.endsWith(".tsx"))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (rel === listTableOwner) continue;
  const src = stripComments(readFileSync(file, "utf8"));
  for (const match of src.matchAll(/<table\b/g)) {
    const end = jsxTagEnd(src, match.index);
    if (end === null) continue;
    const tag = src.slice(match.index, end);
    const classNameMatch = listTableClassNameRe.exec(tag);
    if (!classNameMatch) continue;
    const className = classNameMatch[1] ?? classNameMatch[2] ?? classNameMatch[3] ?? "";
    if (!/\bcatalog-table(?![\w-])/.test(className)) continue;
    if (listTableAllowed.has(rel)) continue;
    failures.push(
      `${rel}:${lineAt(src, match.index)}: renders a <table className="catalog-table"> outside ${listTableOwner}. Render every list screen through CatalogTable so the wrapper, row padding, and empty row come from one owner.`,
    );
  }
}

// #column-alignment-parity
function cellAlignment(tag) {
  const classMatch = /\bclassName\s*=\s*(?:["'`]?([^"'`{}]+)["'`]?|\{[`'"]?([^"'`{}]+)[`'"]?\})/.exec(tag);
  if (classMatch) {
    const cls = classMatch[1] ?? classMatch[2] ?? "";
    if (/\bnum\b/.test(cls)) return "num";
    if (/\bcenter\b/.test(cls)) return "center";
  }
  return "left";
}

for (const file of walkFiles(modulesDir, (entry) => entry.endsWith(".tsx"))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (!rel.includes("/views/") || rel.includes(".test.")) continue;
  if (rel === "src/modules/platform/views/CatalogTable.tsx") continue;
  const src = readFileSync(file, "utf8");

  for (const match of src.matchAll(/<(?:th|td)\b/g)) {
    const end = jsxTagEnd(src, match.index);
    if (end === null) continue;
    const tag = src.slice(match.index, end);
    if (/\btextAlign\b|\btext-align\b/.test(tag)) {
      failures.push(
        `${rel}:${lineAt(src, match.index)}: uses inline textAlign on a table cell. Use shared column alignment classes .num or .center instead.`,
      );
    }
  }

  for (const match of src.matchAll(/<CatalogTable\b[\s\S]*?<\/CatalogTable>/g)) {
    const block = match[0];
    const headersMatch = /headers=\s*\{\[\s*([\s\S]*?)\s*\]\}/.exec(block);
    if (!headersMatch) continue;
    const thMatches = [...headersMatch[1].matchAll(/<th\b/g)];
    const thAligns = thMatches.map((m) => {
      const end = jsxTagEnd(headersMatch[1], m.index);
      return cellAlignment(end !== null ? headersMatch[1].slice(m.index, end) : m[0]);
    });

    const afterHeaders = block.slice(headersMatch.index + headersMatch[0].length);
    for (const trMatch of afterHeaders.matchAll(/<tr\b[\s\S]*?<\/tr>/g)) {
      const tr = trMatch[0];
      if (/colSpan|colspan/i.test(tr)) continue;
      const tdMatches = [...tr.matchAll(/<td\b/g)];
      if (tdMatches.length === 0) continue;
      const tdAligns = tdMatches.map((m) => {
        const end = jsxTagEnd(tr, m.index);
        return cellAlignment(end !== null ? tr.slice(m.index, end) : m[0]);
      });
      for (let i = 0; i < Math.min(thAligns.length, tdAligns.length); i++) {
        if (thAligns[i] !== tdAligns[i]) {
          const at = match.index + headersMatch.index + headersMatch[0].length + trMatch.index;
          failures.push(
            `${rel}:${lineAt(src, at)}: column ${i + 1} cell alignment "${tdAligns[i]}" does not match header alignment "${thAligns[i]}". Use shared column alignment classes .num or .center.`,
          );
        }
      }
    }
  }

  for (const match of src.matchAll(/<table\b[\s\S]*?<\/table>/g)) {
    const block = match[0];
    const theadMatch = /<thead\b[\s\S]*?<\/thead>/.exec(block);
    if (!theadMatch) continue;
    const thMatches = [...theadMatch[0].matchAll(/<th\b/g)];
    const thAligns = thMatches.map((m) => {
      const end = jsxTagEnd(theadMatch[0], m.index);
      return cellAlignment(end !== null ? theadMatch[0].slice(m.index, end) : m[0]);
    });

    const tbodyMatch = /<tbody\b[\s\S]*?<\/tbody>/.exec(block);
    const bodyStr = tbodyMatch ? tbodyMatch[0] : block.slice(theadMatch.index + theadMatch[0].length);
    const bodyOffset = tbodyMatch ? tbodyMatch.index : theadMatch.index + theadMatch[0].length;

    for (const trMatch of bodyStr.matchAll(/<tr\b[\s\S]*?<\/tr>/g)) {
      const tr = trMatch[0];
      if (/colSpan|colspan/i.test(tr)) continue;
      const tdMatches = [...tr.matchAll(/<td\b/g)];
      if (tdMatches.length === 0) continue;
      const tdAligns = tdMatches.map((m) => {
        const end = jsxTagEnd(tr, m.index);
        return cellAlignment(end !== null ? tr.slice(m.index, end) : m[0]);
      });
      for (let i = 0; i < Math.min(thAligns.length, tdAligns.length); i++) {
        if (thAligns[i] !== tdAligns[i]) {
          const at = match.index + bodyOffset + trMatch.index;
          failures.push(
            `${rel}:${lineAt(src, at)}: column ${i + 1} cell alignment "${tdAligns[i]}" does not match header alignment "${thAligns[i]}". Use shared column alignment classes .num or .center.`,
          );
        }
      }
    }
  }
}

// #shared-drawer-print
const printDrawerOwner = "src/modules/platform/views/Drawer.tsx";
const customPrintSignalRe =
  /\b(?:sales-print|drawer-header__print)\b|aria-label\s*=\s*["']In["']|labelFor\(\s*["']action["']\s*,\s*["']print["']\s*\)/;

function jsxTagEnd(src, start) {
  let index = start + 1;
  let braces = 0;
  let quote = null;
  while (index < src.length) {
    const ch = src[index];
    if (quote !== null) {
      if (ch === "\\") {
        index += 2;
        continue;
      }
      if (ch === quote) quote = null;
      index += 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
      index += 1;
      continue;
    }
    if (ch === "{") {
      braces += 1;
      index += 1;
      continue;
    }
    if (ch === "}") {
      braces -= 1;
      index += 1;
      continue;
    }
    if (ch === ">" && braces === 0) return index + 1;
    index += 1;
  }
  return null;
}

function withoutDrawerOnPrint(src) {
  const chars = [...src];
  for (const match of src.matchAll(/<Drawer\b/g)) {
    const tagEnd = jsxTagEnd(src, match.index);
    if (tagEnd === null) continue;
    const tag = src.slice(match.index, tagEnd);
    const attr = /\bonPrint\s*=/.exec(tag);
    if (!attr) continue;
    let at = match.index + attr.index + attr[0].length;
    while (at < tagEnd && /\s/.test(src[at])) at += 1;
    let end = at;
    if (src[at] === "{") {
      let depth = 0;
      let quote = null;
      for (let index = at; index < tagEnd; index += 1) {
        const ch = src[index];
        if (quote !== null) {
          if (ch === "\\") {
            index += 1;
            continue;
          }
          if (ch === quote) quote = null;
          continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") {
          quote = ch;
          continue;
        }
        if (ch === "{") depth += 1;
        else if (ch === "}") {
          depth -= 1;
          if (depth === 0) {
            end = index + 1;
            break;
          }
        }
      }
    }
    for (let index = at; index < end; index += 1) chars[index] = " ";
  }
  return chars.join("");
}

for (const file of walkFiles(modulesDir, (entry) => entry.endsWith(".tsx"))) {
  const rel = path.relative(root, file).replaceAll("\\", "/");
  if (!rel.includes("/views/") || rel.includes(".test.")) continue;
  if (rel === printDrawerOwner || printOrExportPath(rel)) continue;
  const src = readFileSync(file, "utf8");
  const outside = withoutDrawerOnPrint(src);
  for (const match of outside.matchAll(/\bwindow\.print\b/g)) {
    failures.push(
      `${rel}:${lineAt(outside, match.index)}: calls window.print outside a <Drawer onPrint> prop. Pass onPrint to the shared Drawer so one print icon renders.`,
    );
  }
  for (const match of src.matchAll(/<button\b/g)) {
    const tagEnd = jsxTagEnd(src, match.index);
    if (tagEnd === null) continue;
    const open = src.slice(match.index, tagEnd);
    const after = src.slice(tagEnd, tagEnd + 40);
    if (!customPrintSignalRe.test(open) && !/>\s*In\s*</.test(after)) continue;
    failures.push(
      `${rel}:${lineAt(src, match.index)}: renders a custom print button. Pass onPrint to <Drawer> so the shared header icon is the only print control.`,
    );
  }
}

// #cloudflare-checkout-state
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

// #screenshot-one-owner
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
