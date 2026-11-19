// #corrections
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "docs/tech/corrections.tsv");
const STATUSES = new Set(["open", "closed"]);
const failures = [];

if (!existsSync(file)) failures.push("docs/tech/corrections.tsv is missing");
else {
  const lines = readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "");
  const header = lines.shift()?.split("\t");
  const required = ["date", "symptom", "class", "gate", "status"];
  if (!header || required.some((cell) => !header.includes(cell))) {
    failures.push(`corrections.tsv header must contain ${required.join(", ")}`);
  } else {
    lines.forEach((line, index) => {
      const where = `docs/tech/corrections.tsv:${index + 2}`;
      const cells = line.split("\t");
      if (cells.length !== header.length) {
        failures.push(`${where} has ${cells.length} cells, header has ${header.length}`);
        return;
      }
      const row = Object.fromEntries(header.map((key, i) => [key, cells[i].trim()]));
      if (!STATUSES.has(row.status)) failures.push(`${where} status must be open or closed`);
      if (!row.symptom) failures.push(`${where} needs a symptom`);
      if (!row.class) failures.push(`${where} needs a class`);
      if (row.status === "open") return;
      const [gateFile, needle] = row.gate.split("#");
      if (!gateFile || !needle) {
        failures.push(`${where} closed row needs gate as <file>#<needle>`);
        return;
      }
      const target = path.join(root, gateFile);
      if (!existsSync(target)) {
        failures.push(`${where} gate file ${gateFile} does not exist`);
        return;
      }
      if (!readFileSync(target, "utf8").includes(needle)) failures.push(`${where} gate ${row.gate} no longer resolves`);
    });
  }
}

if (failures.length) {
  for (const failure of failures) console.error(`  FAIL  ${failure}`);
  process.exit(1);
}
console.log("corrections: every closed row resolves");
