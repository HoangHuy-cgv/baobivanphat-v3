import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const file = path.join(root, "docs", "FEATURES.md");
const specsDir = path.join(root, "tests", "e2e");

const STATUSES = new Set(["shipped", "planned"]);
const SPEC_PATH = /^tests\/e2e\/[\w.-]+\.spec\.ts$/;
const failures = [];

const lines = readFileSync(file, "utf8").split(/\r?\n/);
let header = null;
const rows = [];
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
  if (!/^[A-Z]\d+$/.test(cells[0] ?? "")) continue;

  const id = cells[0];
  if (header === null) {
    failures.push(`${where} ${id} sits under no table header`);
    continue;
  }
  const at = (name) => cells[header.indexOf(name)] ?? "";
  const status = at("Status");
  const specCell = at("Spec");
  rows.push(id);

  if (!STATUSES.has(status)) {
    failures.push(`${where} ${id} has status "${status}", not shipped or planned`);
    continue;
  }
  if (status === "planned") continue;

  const specs = [];
  for (const spec of specCell.split(",").map((entry) => entry.trim())) {
    if (!SPEC_PATH.test(spec)) {
      failures.push(`${where} ${id} is shipped but names "${spec}", not a tests/e2e spec`);
      continue;
    }
    if (!existsSync(path.join(root, spec))) {
      failures.push(`${where} ${id} is shipped but ${spec} does not exist`);
      continue;
    }
    specs.push(spec);
  }
  if (specs.length === 0) failures.push(`${where} ${id} is shipped but names no spec`);
  shippedRows.push({ where, id, specs });
}

function taggedIds(source) {
  const ids = new Set();
  for (const match of source.matchAll(/\btag\s*:\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g)) {
    for (const id of match[1].matchAll(/@([A-Z]\d+)\b/g)) ids.add(id[1]);
  }
  return ids;
}

const specTags = new Map();
function tagsOf(spec) {
  if (!specTags.has(spec)) specTags.set(spec, taggedIds(readFileSync(path.join(root, spec), "utf8")));
  return specTags.get(spec);
}

for (const row of shippedRows) {
  const missing = row.specs.filter((spec) => !tagsOf(spec).has(row.id));
  if (missing.length === 0) continue;
  failures.push(
    `${row.where} ${row.id} is shipped but ${missing.join(", ")} has no test carrying the tag "@${row.id}" - add { tag: ["@${row.id}"] } to the test that asserts this row in that spec`,
  );
}

if (rows.length === 0) failures.push("docs/FEATURES.md has no feature rows");

const named = new Set(shippedRows.flatMap((row) => row.specs));
const specsOnDisk = readdirSync(specsDir)
  .filter((name) => name.endsWith(".spec.ts"))
  .sort();
for (const name of specsOnDisk) {
  if (!named.has(`tests/e2e/${name}`)) {
    failures.push(`tests/e2e/${name} is not named by any shipped row in docs/FEATURES.md`);
  }
}

if (failures.length > 0) {
  console.error(`features: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`features: ${rows.length} rows, ${shippedRows.length} shipped, ${specsOnDisk.length} specs named`);
