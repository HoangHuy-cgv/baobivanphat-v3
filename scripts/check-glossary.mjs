import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const businessDirectory = path.join(root, "docs", "business");
const glossaryFile = path.join(businessDirectory, "glossary.md");
const allowlistFile = path.join(businessDirectory, "glossary-allowlist.tsv");

const identifierPattern = /^(?:[a-z][a-z0-9_]{2,}|[A-Z]{2,4})$/;
const backticked = (line) => [...line.matchAll(/`([^`\n]+)`/g)].map((match) => match[1].trim());

const glossaryTerms = new Set();
const glossaryProblems = [];
const glossaryLines = readFileSync(glossaryFile, "utf8").split("\n");
let glossaryColumns = null;
glossaryLines.forEach((line, index) => {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|")) {
    glossaryColumns = null;
    return;
  }
  const cells = trimmed.split("|").slice(1, -1);
  if (/^\|[\s:|-]+\|$/.test(trimmed)) return;
  if (glossaryColumns === null) {
    glossaryColumns = cells.length;
    return;
  }
  if (cells.length !== glossaryColumns) {
    glossaryProblems.push(`glossary.md line ${index + 1}: ${cells.length} cells, its table has ${glossaryColumns}`);
  }
});
for (const line of glossaryLines) {
  if (!line.trim().startsWith("|")) continue;
  for (const term of backticked(line)) glossaryTerms.add(term);
}

const used = new Map();
for (const file of readdirSync(businessDirectory).filter((name) => name.endsWith(".md"))) {
  const lines = readFileSync(path.join(businessDirectory, file), "utf8").split("\n");
  lines.forEach((line) => {
    for (const term of backticked(line)) {
      if (!identifierPattern.test(term)) continue;
      if (!used.has(term)) used.set(term, new Set());
      used.get(term).add(file);
    }
  });
}

const allowed = new Map();
const allowlistProblems = [];
readFileSync(allowlistFile, "utf8")
  .split("\n")
  .slice(1)
  .forEach((line, index) => {
    if (line.trim() === "") return;
    const row = line.split("\t");
    const where = `glossary-allowlist.tsv line ${index + 2}`;
    if (row.length !== 2) {
      allowlistProblems.push(`${where}: expected 2 columns, found ${row.length}`);
      return;
    }
    const term = row[0].trim();
    const reason = row[1].trim();
    if (!identifierPattern.test(term)) allowlistProblems.push(`${where}: "${term}" is not an identifier`);
    if (reason === "") allowlistProblems.push(`${where}: "${term}" has no reason`);
    if (allowed.has(term)) allowlistProblems.push(`${where}: "${term}" is listed twice`);
    allowed.set(term, reason);
  });

const problems = [...glossaryProblems, ...allowlistProblems];
for (const [term, reason] of allowed) {
  if (glossaryTerms.has(term)) problems.push(`allowlist entry "${term}" is redundant, the glossary has that row`);
  if (!used.has(term)) problems.push(`allowlist entry "${term}" is stale, no business doc uses it (${reason})`);
}

if (glossaryTerms.size === 0) problems.push("glossary.md has no table rows, so the parse is broken");
if (used.size === 0) problems.push("no identifier found in docs/business, so the scan is broken");

const uncovered = [...used.keys()].filter((term) => !glossaryTerms.has(term) && !allowed.has(term)).sort();

if (problems.length > 0) {
  for (const problem of problems) console.error(`  ${problem}`);
}
if (uncovered.length > 0) {
  console.error(`glossary coverage: ${uncovered.length} identifier(s) in docs/business have no glossary row`);
  for (const term of uncovered) console.error(`  ${term}  (${[...used.get(term)].sort().join(", ")})`);
  console.error("Add a row to docs/business/glossary.md, or a reason to docs/business/glossary-allowlist.tsv.");
}
if (problems.length > 0 || uncovered.length > 0) {
  if (problems.length > 0) console.error(`glossary coverage: ${problems.length} glossary problem(s)`);
  process.exit(1);
}

console.log(
  `glossary coverage ok: ${used.size} identifiers, ${glossaryTerms.size} glossary terms, ${allowed.size} allowlisted`,
);
