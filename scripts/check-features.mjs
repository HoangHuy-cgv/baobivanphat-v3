import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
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
  }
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

if (failures.length > 0) {
  console.error(`features: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  console.error(`features: ${rows} rows, ${shipped} shipped, ${planned} planned`);
  process.exit(1);
}

console.log(
  `features: ${rows} rows, ${shipped} shipped, ${planned} planned, ${specsOnDisk.length} specs named`,
);
