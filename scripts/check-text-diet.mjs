// Faithful text-diet enforcement. Each check below encodes one machine-verifiable
// claim from the agent-facing docs, and each must FAIL on its constructed
// violation (proof/ablation-checks/fixtures/<check>/) and PASS on the clean tree.
// Run: node scripts/check-text-diet.mjs [repo-root].
//
// Scope decisions (recorded, not silent):
// - C18 covers the list-screen contract only. Detail/form drawers (*Drawer.tsx),
//   print output (Print*.tsx, *Slip*.tsx), the CatalogTable component itself,
//   and raw tables in files that never use the list-screen contract
//   (no catalog-section/catalog-table markers, e.g. order-lines detail tables)
//   are out: CatalogTable would force list chrome (scroll wrapper, generic
//   empty row) onto layouts that do not have it, changing rendered output.
// - C17 test carve-out (also stated in docs/tech/labels.md): *.test.* and
//   *.spec.* files may hold Vietnamese literals (assertions) and may read the
//   generated registry to assert generation.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const failures = [];
const fail = (check, line) => failures.push(`[${check}] ${line}`);
const rel = (p) => path.relative(root, p).replaceAll("\\", "/");

function walk(dir, test, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, test, out);
    else if (test(entry.name)) out.push(full);
  }
  return out;
}

const isTestFile = (file) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file);
const VI = /[À-ỹđĐ]/;

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

// C16: glossary label rows (docs/business/glossary.md section 0).
// "The code cell is namespace/code, lower snake on both sides. A bare code is
// never a key." + "One code, one row. One text, one spelling."
// A table is a label table when at least one body row carries a strict code;
// every backticked first cell in such a table must then be a strict code.
function checkGlossaryShape() {
  const name = "glossary-shape";
  const file = path.join(root, "docs", "business", "glossary.md");
  if (!existsSync(file)) return fail(name, "docs/business/glossary.md is missing");
  const NO_TEXT = new Set(["", "-", "\u2014", "\u2013"]);
  const STRICT = /^`([a-z_]+)\/([a-z0-9_]+)`$/;
  const BARE = /^`[a-z_]+`$/;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  let table = null;
  const codes = new Map();
  const texts = new Map();
  const flush = () => {
    if (!table || !table.isLabel) { table = null; return; }
    for (const row of table.rows) {
      const cell = row.code;
      if (STRICT.test(cell)) {
        const key = cell.slice(1, -1);
        if (codes.has(key)) fail(name, `${key} has two label rows, want one (line ${row.line})`);
        else codes.set(key, row.line);
        const text = row.text;
        if (!NO_TEXT.has(text)) {
          if (texts.has(text)) {
            fail(name, `duplicate label text ${JSON.stringify(text)} on ${texts.get(text)} and ${key} (line ${row.line}); one text, one spelling`);
          } else texts.set(text, key);
        }
        const raw = row.rawText;
        const inner = raw.replace(/^ /, "").replace(/ $/, "");
        if (/^ /.test(inner) || / $/.test(inner)) fail(name, `${key} label cell has a leading or trailing space (line ${row.line})`);
      } else if (BARE.test(cell)) {
        fail(name, `${cell} is a bare code and never a key; use namespace/code (line ${row.line})`);
      } else if (/^`[^`]+`$/.test(cell)) {
        fail(name, `${cell} is a malformed code; want lower-snake namespace/code (line ${row.line})`);
      }
    }
    table = null;
  };
  lines.forEach((line, idx) => {
    if (!line.startsWith("|")) { if (table) flush(); return; }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (/^:?-+:?$/.test(cells[0] ?? "")) return;
    if (table === null) { table = { rows: [], isLabel: false }; return; }
    const cell = cells[0] ?? "";
    if (STRICT.test(cell)) table.isLabel = true;
    table.rows.push({ code: cell, text: cells[1] ?? "", rawText: line.split("|").slice(1, -1)[1] ?? "", line: idx + 1 });
  });
  if (table) flush();
  if (codes.size === 0) fail(name, "no label rows parsed from the glossary");
  if (!failures.some((f) => f.startsWith(`[${name}]`))) console.log(`[${name}] pass: ${codes.size} label rows, unique codes, unique texts, clean cells`);
}

// C17: labels accessor rule (docs/tech/labels.md "What owns what").
// A view or service imports the accessor (src/labels/index.ts), never the
// generated registry (src/labels/labels.ts) directly or through a barrel, and a
// non-test source file with a Vietnamese literal must go through the accessor.
function checkLabelsAccessor() {
  const name = "labels-accessor";
  const idx = path.join(root, "src", "labels", "index.ts");
  const reg = path.join(root, "src", "labels", "labels.ts");
  const barrels = new Set();
  for (const f of walk(path.join(root, "src"), (n) => /\.(ts|tsx)$/.test(n))) {
    if (path.resolve(f) === path.resolve(idx) || isTestFile(f)) continue;
    if (rel(f).startsWith("src/labels/")) continue;
    const src = readFileSync(f, "utf8");
    if (/labels\/labels(\.ts)?["']/.test(src)) barrels.add(path.resolve(f));
  }
  const files = ["src", "api", "app"]
    .flatMap((dir) => walk(path.join(root, dir), (n) => /\.(ts|tsx)$/.test(n)))
    .filter((f) => !isTestFile(f));
  let scanned = 0;
  for (const file of files) {
    if (rel(file) === "src/labels/labels.ts" || rel(file).startsWith("src/labels/")) continue;
    if (/seed/i.test(file)) continue;
    const src = readFileSync(file, "utf8");
    if (/(["'])src\/labels\/labels(\.ts)?\1/.test(src) || /labels\/labels(\.ts)?["']/.test(src)) {
      fail(name, `${rel(file)} imports the generated registry; use src/labels/index.ts`);
      continue;
    }
    const clean = stripComments(src);
    const imps = [...clean.matchAll(/import\s+[^;]*?from\s*["']([^"']+)["']/g)].map((m) => m[1]);
    for (const spec of imps) {
      if (/^\./.test(spec)) {
        const resolved = path.resolve(path.dirname(file), spec);
        const hit = [...barrels].some((b) => resolved === b.replace(/\.(ts|tsx)$/, "") || resolved === b);
        if (hit && /\bLABELS\b/.test(clean)) {
          fail(name, `${rel(file)} imports the generated registry through a barrel; use src/labels/index.ts`);
          break;
        }
      }
    }
    if (!/labelFor|labelMap|labels\/index/.test(src)) {
      const noRegex = clean
        .split("\n")
        .filter((l) => !/\/[^/\n]*[À-ỹđĐ][^/\n]*\/[dgimsuy]*\s*[,;).]/.test(l))
        .join("\n");
      if (VI.test(noRegex)) {
        fail(name, `${rel(file)} holds a Vietnamese literal with no accessor import; use labelFor/labelMap from src/labels/index.ts`);
      }
    }
    scanned += 1;
  }
  if (!failures.some((f) => f.startsWith(`[${name}]`))) console.log(`[${name}] pass: ${scanned} non-test sources use the accessor only`);
}

// C18: one list table (docs/tech/module-spec.md section 2.2).
// Every list screen renders through CatalogTable, never copies the wrapper.
// A file violates when it holds raw <table JSX, uses the list-screen contract
// (catalog-section or catalog-table markers), and never renders <CatalogTable.
// See the scope note at the top of this file for the carve-outs and why.
function checkOneListTable() {
  const name = "one-list-table";
  const self = rel(path.join(root, "src", "modules", "platform", "views", "CatalogTable.tsx"));
  const views = walk(path.join(root, "src", "modules"), (n) => n.endsWith(".tsx"))
    .filter((f) => rel(f).includes("/views/") && !isTestFile(f) && rel(f) !== self)
    .filter((f) => !/Drawer\.tsx$/.test(f) && !/(^|\/)Print[^/]*\.tsx$/.test(f) && !/Slip\.tsx$/.test(f));
  let scanned = 0;
  for (const file of views) {
    const src = stripComments(readFileSync(file, "utf8"));
    if (!/<table[\s>]/.test(src)) { scanned += 1; continue; }
    if (/<CatalogTable[\s/>]/.test(src)) { scanned += 1; continue; }
    if (!/catalog-section|catalog-table/.test(src)) { scanned += 1; continue; }
    fail(name, `${rel(file)} copies the list wrapper with a raw <table> instead of rendering <CatalogTable>`);
    scanned += 1;
  }
  if (!failures.some((f) => f.startsWith(`[${name}]`))) console.log(`[${name}] pass: ${scanned} views render list tables through CatalogTable`);
}

// C19: dates are formatted in one place, never in a service.
// No service formats a date by hand: no toISOString slice, no vi-VN
// toLocaleString date, no Date-to-string coercion, no manual getDate/getMonth/
// getFullYear assembly. Views have their own owner (SmartDate); services must
// pass dates through instead of printing them.
function checkServiceDates() {
  const name = "service-dates";
  // Name-based heuristic, stated plainly: without type info the check keys on
  // Date-object identifiers (a trailing date|Date|At|timestamp|datetime).
  const DATEOBJ = /([Dd]ate|At|timestamp|datetime)$/;
  const id = "([A-Za-z_$][\\w$]*)";
  const banned = [
    [/\.toISOString\(\)\s*\.\s*(slice|substring|substr)\s*\(/, "toISOString().slice"],
    [/\.toLocaleString\s*\(\s*["']vi-VN["']\s*,\s*\{[^}]*(year|month|day|weekday|era)[^}]*\}/, "toLocaleString(vi-VN) date"],
    [new RegExp(`String\\s*\\(\\s*${id}\\s*\\)`), "String(date) coercion", true],
    [new RegExp(`""\\s*\\+\\s*${id}`), '"" + date coercion', true],
    [new RegExp(`${id}\\s*\\+\\s*""`), 'date + "" coercion', true],
    [/`[^`]*\$\{([A-Za-z_$][\w$]*)[^}]*\}[^`]*`/, "template Date coercion", true],
    [/\.(getFullYear|getMonth|getDate)\s*\(\)/, "manual date parts"],
  ];
  const files = ["src", "api"]
    .flatMap((dir) => walk(path.join(root, dir), (n) => /\.(ts|tsx)$/.test(n)))
    .filter((f) => !rel(f).includes("/views/") && !isTestFile(f) && !rel(f).startsWith("src/labels/"));
  let scanned = 0;
  for (const file of files) {
    const src = stripComments(readFileSync(file, "utf8"));
    for (const [pattern, label, checkName] of banned) {
      const m = pattern.exec(src);
      if (!m) continue;
      if (checkName && !DATEOBJ.test(m[1] ?? "") && !DATEOBJ.test(m[2] ?? "")) continue;
      fail(name, `${rel(file)} formats a date by hand (${label}); pass dates through instead of printing them`);
      break;
    }
    scanned += 1;
  }
  if (!failures.some((f) => f.startsWith(`[${name}]`))) console.log(`[${name}] pass: ${scanned} services format no date by hand`);
}

checkGlossaryShape();
checkLabelsAccessor();
checkOneListTable();
checkServiceDates();

if (failures.length > 0) {
  for (const line of failures) console.log(line);
  console.log(`text-diet: FAIL (${failures.length} violation(s))`);
  process.exit(1);
} else {
  console.log("text-diet: pass (C16 glossary-shape, C17 labels-accessor, C18 one-list-table, C19 service-dates)");
}
