import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const file = path.join(root, "docs", "FEATURES.md");

const SPEC_PATH = /^tests\/e2e\/[\w.-]+\.spec\.ts$/;
const UNIT_PATH = /^src\/.*\.test\.ts$/;
const failures = [];

function paths(cell) {
  return cell
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "");
}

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
  const declaredSpecs = paths(at("Spec"));
  const declaredUnits = paths(at("Unit"));
  rows.push(id);

  const specs = [];
  for (const spec of declaredSpecs) {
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
  const units = [];
  for (const unit of declaredUnits) {
    if (!UNIT_PATH.test(unit)) {
      failures.push(`${where} ${id} names "${unit}", not a src unit test`);
      continue;
    }
    if (!existsSync(path.join(root, unit))) {
      failures.push(`${where} ${id} names ${unit}, which does not exist`);
      continue;
    }
    units.push(unit);
  }
  if (specs.length === 0 && units.length === 0) failures.push(`${where} ${id} names no spec or unit test`);
  if (declaredSpecs.length === 0 && declaredUnits.length > 0 && at("Why no UI").trim() === "") {
    failures.push(`${where} ${id} Why no UI is empty`);
  }
  checkedRows.push({ where, id, specs, units });
}

function taggedIds(source) {
  const ids = new Set();
  for (const match of source.matchAll(/\btag\s*:\s*(\[[^\]]*\]|"[^"]*"|'[^']*')/g)) {
    for (const id of match[1].matchAll(/@([A-Z]\d+)\b/g)) ids.add(id[1]);
  }
  return ids;
}

function unitTagIds(source) {
  const ids = new Set();
  const lines = source.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (!/^\s*(?:it|test)(?:\.\w+)?\s*\(/.test(line)) continue;
    const inline = line.match(/\/\/[^\n]*@([A-Z]\d+)\b/);
    if (inline) {
      ids.add(inline[1]);
      continue;
    }
    const above = (lines[index - 1] ?? "").match(/^\s*\/\/\s*@([A-Z]\d+)\b/);
    if (above) ids.add(above[1]);
  }
  return ids;
}

const specTags = new Map();
function tagsOf(spec) {
  if (!specTags.has(spec)) specTags.set(spec, taggedIds(readFileSync(path.join(root, spec), "utf8")));
  return specTags.get(spec);
}

const unitTags = new Map();
function unitTagsOf(unit) {
  if (!unitTags.has(unit)) unitTags.set(unit, unitTagIds(readFileSync(path.join(root, unit), "utf8")));
  return unitTags.get(unit);
}

for (const row of checkedRows) {
  const missingSpecs = row.specs.filter((spec) => !tagsOf(spec).has(row.id));
  if (missingSpecs.length > 0) {
    failures.push(
      `${row.where} ${row.id} has no test carrying the tag "@${row.id}" in ${missingSpecs.join(", ")} - add { tag: ["@${row.id}"] } to the test that asserts this row in that spec`,
    );
  }
  const missingUnits = row.units.filter((unit) => !unitTagsOf(unit).has(row.id));
  if (missingUnits.length > 0) {
    failures.push(
      `${row.where} ${row.id} has no unit test carrying the tag "@${row.id}" in ${missingUnits.join(", ")} - add "// @${row.id}" on or immediately above the it(...)/test(...) that asserts this row`,
    );
  }
}

if (rows.length === 0) failures.push("docs/FEATURES.md has no feature rows");

if (failures.length > 0) {
  console.error(`features: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`features: ${rows.length} rows, each naming a verified carrier that carries its tag`);
