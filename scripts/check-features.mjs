import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { readLabelRows } from "./lib/markdown.mjs";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const file = path.join(root, "docs/FEATURES.md");
const specsDir = path.join(root, "tests/e2e");

const STATUSES = new Set(["shipped", "planned"]);
const SPEC_PATH = /^tests\/e2e\/[\w.-]+\.spec\.ts$/;
const failures = [];

const lines = readFileSync(file, "utf8").split(/\r?\n/);
let header = null;
let rows = 0;
let shipped = 0;
let planned = 0;
const shippedSpecs = new Set();
const shippedRows = [];

for (const [index, line] of lines.entries()) {
  const where = `docs/FEATURES.md:${index + 1}`;
  if (!line.startsWith("|")) {
    header = null;
    continue;
  }

  const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
  if (cells[0] === "ID" && cells[1] === "Feature") {
    header = cells;
    if (!header.includes("Status")) failures.push(`${where} table header has no Status column`);
    if (!header.includes("Spec")) failures.push(`${where} table header has no Spec column`);
    continue;
  }
  if (!/^[A-Z]\d+$/.test(cells[0])) continue;

  rows += 1;
  const id = cells[0];
  if (header === null) {
    failures.push(`${where} ${id} sits under no table header`);
    continue;
  }
  const at = (name) => header.indexOf(name);
  const status = cells[at("Status")] ?? "";
  const specCell = cells[at("Spec")] ?? "";

  if (!STATUSES.has(status)) {
    failures.push(`${where} ${id} has status "${status}", not shipped or planned`);
    continue;
  }
  if (status === "planned") {
    planned += 1;
    continue;
  }

  shipped += 1;
  const rowSpecs = [];
  for (const spec of specCell.split(",").map((entry) => entry.trim())) {
    if (!SPEC_PATH.test(spec)) {
      failures.push(`${where} ${id} is shipped but names "${spec}", not a tests/e2e spec`);
      continue;
    }
    if (!existsSync(path.join(root, spec))) {
      failures.push(`${where} ${id} is shipped but ${spec} does not exist`);
      continue;
    }
    shippedSpecs.add(spec);
    rowSpecs.push(spec);
  }
  shippedRows.push({ where, id, specs: rowSpecs });
}

// #feature-tags
function taggedIds(source) {
  const ids = new Set();
  for (const match of source.matchAll(/\btag\s*:\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g)) {
    for (const id of match[1].matchAll(/@([A-Z]\d+)\b/g)) ids.add(id[1]);
  }
  return ids;
}

const specTags = new Map();
function tagsOf(spec) {
  if (!specTags.has(spec)) {
    specTags.set(spec, taggedIds(readFileSync(path.join(root, spec), "utf8")));
  }
  return specTags.get(spec);
}

for (const row of shippedRows) {
  if (row.specs.length === 0) continue;
  const missing = row.specs.filter((spec) => !tagsOf(spec).has(row.id));
  if (missing.length === 0) continue;
  failures.push(
    `${row.where} ${row.id} is shipped but ${missing.join(", ")} has no test carrying the tag "@${row.id}" — add { tag: ["@${row.id}"] } to the test that asserts this row in that spec`,
  );
}

if (rows === 0) failures.push("docs/FEATURES.md has no feature rows");

const specsOnDisk = readdirSync(specsDir)
  .filter((name) => name.endsWith(".spec.ts"))
  .sort();
for (const name of specsOnDisk) {
  if (!shippedSpecs.has(`tests/e2e/${name}`)) {
    failures.push(`tests/e2e/${name} is not named by any shipped row in docs/FEATURES.md`);
  }
}

// #mounted-modules
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitClauses(line) {
  return line.split(/;\s+|\.\s+|\s*\|\s*|\bwhile\b/i);
}

const modulesDir = path.join(root, "src/modules");
const glossaryPath = path.join(root, "docs/business/glossary.md");
const screenLabels = existsSync(glossaryPath)
  ? new Map(
      readLabelRows(glossaryPath)
        .filter((row) => row.namespace === "screen")
        .map((row) => [row.code, row.text]),
    )
  : new Map();
const allScreenTexts = [...screenLabels.values()];

const statusDocs = ["docs/FEATURES.md", "docs/BACKLOG.md", "docs/features/README.md"]
  .filter((rel) => existsSync(path.join(root, rel)))
  .map((rel) => ({
    rel,
    lines: readFileSync(path.join(root, rel), "utf8").split(/\r?\n/),
  }));

function isDocumentedStage1Stub(term) {
  const pattern = new RegExp(`(?<![a-z0-9_/-])/?${escapeRegExp(term)}(?![a-z0-9_/-])`, "i");
  return statusDocs.some((doc) =>
    doc.lines.some((line) =>
      splitClauses(line).some(
        (clause) => /\bStage 1 (?:stub|placeholder)\b/i.test(clause) && pattern.test(clause),
      ),
    ),
  );
}

const mountedTerms = [];
if (existsSync(modulesDir)) {
  for (const entry of readdirSync(modulesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const mod = entry.name;
    const entryFile = path.join(modulesDir, mod, "entry.tsx");
    if (!existsSync(entryFile)) continue;
    const entrySrc = readFileSync(entryFile, "utf8");
    const routes = [...entrySrc.matchAll(/path:\s*"([^"]+)"/g)]
      .map((match) => match[1].replace(/^\/+/, ""))
      .filter(Boolean);
    const terms = new Set();
    if (mod !== "access" && !isDocumentedStage1Stub(mod)) {
      terms.add(mod);
      const modLabel = screenLabels.get(mod);
      if (modLabel) terms.add(modLabel);
    }
    for (const route of routes) {
      const hasOwnEntry = existsSync(path.join(modulesDir, route, "entry.tsx"));
      if (((mod === "access" && !hasOwnEntry) || route === mod) && isDocumentedStage1Stub(route)) {
        continue;
      }
      terms.add(route);
      terms.add(`/${route}`);
      const routeLabel = screenLabels.get(route);
      if (routeLabel) terms.add(routeLabel);
    }
    if (terms.size > 0) mountedTerms.push({ mod, terms: [...terms] });
  }
}

const UNMOUNTED_CLAIM = /\b(?:not mounted|no route)\b|\bno module\s+`?entry\.tsx`?/i;

function clauseMentionsTerm(clause, term) {
  if (/^[a-z0-9_/-]+$/i.test(term)) {
    const pattern = new RegExp(`(?<![a-z0-9_/-])${escapeRegExp(term)}(?![a-z0-9_/-])`, "i");
    return pattern.test(clause);
  }
  const longer = allScreenTexts
    .filter((other) => other !== term && other.startsWith(term))
    .map((other) => escapeRegExp(other.slice(term.length)));
  const suffixGuard = longer.length > 0 ? `(?!${longer.join("|")})` : "";
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])${escapeRegExp(term)}${suffixGuard}(?![\\p{L}\\p{N}_])`,
    "u",
  );
  return pattern.test(clause);
}

for (const doc of statusDocs) {
  for (const [index, line] of doc.lines.entries()) {
    for (const clause of splitClauses(line)) {
      const claim = UNMOUNTED_CLAIM.exec(clause);
      if (!claim) continue;
      for (const { mod, terms } of mountedTerms) {
        const hit = terms.find((term) => clauseMentionsTerm(clause, term));
        if (hit) {
          failures.push(
            `${doc.rel}:${index + 1} claims "${hit}" is "${claim[0]}", but src/modules/${mod}/entry.tsx exists`,
          );
          break;
        }
      }
    }
  }
}

const FORBIDDEN_FEATURE_TOKENS = [
  "fit-page.ts",
  "data-detail=",
  ".tsx",
  "drizzle-orm",
  "sqliteTable",
];
const featuresDocsDir = path.join(root, "docs/features");
if (existsSync(featuresDocsDir)) {
  for (const name of readdirSync(featuresDocsDir).filter((entry) => entry.endsWith(".md")).sort()) {
    const rel = `docs/features/${name}`;
    const docLines = readFileSync(path.join(featuresDocsDir, name), "utf8").split(/\r?\n/);
    for (const [index, line] of docLines.entries()) {
      for (const token of FORBIDDEN_FEATURE_TOKENS) {
        if (line.includes(token)) {
          failures.push(
            `${rel}:${index + 1} mentions forbidden internal implementation token "${token}"`,
          );
        }
      }
    }
  }
}

if (failures.length > 0) {
  console.error(`features: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  console.error(`features: ${rows} rows, ${shipped} shipped, ${planned} planned`);
  process.exit(1);
}

console.log(
  `features: ${rows} rows, ${shipped} shipped, ${planned} planned, ${specsOnDisk.length} specs named`,
);
