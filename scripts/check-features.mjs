import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const file = path.join(root, "docs", "FEATURES.md");

const SPEC_PATH = /^tests\/e2e\/[\w.-]+\.spec\.ts$/;
const failures = [];

const lines = readFileSync(file, "utf8").split(/\r?\n/);
let header = null;
const rows = [];
const checkedRows = [];

for (const [index, line] of lines.entries()) {
  const where = `docs/FEATURES.md:${index + 1}`;
  if (!line.startsWith("|")) {
    header = null;
    continue;
  }
  const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
  if (cells[0] === "ID" && cells[1] === "Feature") {
    header = cells;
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
  const specCell = at("Spec");
  rows.push(id);

  const specs = [];
  for (const spec of specCell.split(",").map((entry) => entry.trim())) {
    if (!SPEC_PATH.test(spec)) {
      failures.push(`${where} ${id} names "${spec}", not a tests/e2e spec`);
      continue;
    }
    if (!existsSync(path.join(root, spec))) {
      failures.push(`${where} ${id} names ${spec}, which does not exist`);
      continue;
    }
    specs.push(spec);
  }
  if (specs.length === 0) failures.push(`${where} ${id} names no spec`);
  checkedRows.push({ where, id, specs });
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

for (const row of checkedRows) {
  const missing = row.specs.filter((spec) => !tagsOf(spec).has(row.id));
  if (missing.length === 0) continue;
  failures.push(
    `${row.where} ${row.id} has no test carrying the tag "@${row.id}" in ${missing.join(", ")} - add { tag: ["@${row.id}"] } to the test that asserts this row in that spec`,
  );
}

if (rows.length === 0) failures.push("docs/FEATURES.md has no feature rows");

if (failures.length > 0) {
  console.error(`features: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`features: ${rows.length} rows, each naming a spec that carries its tag`);
