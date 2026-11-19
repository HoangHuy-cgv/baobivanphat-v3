// #corrections
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "docs/tech/corrections.tsv");
const missingGatesFile = path.join(root, "docs/tech/.missing-gates");
const CLASSES = new Set(["architecture", "observer", "routine", "local", "flake", "security", "docs"]);
const STATUSES = new Set(["open", "closed", "accepted-risk"]);
const failures = [];
const planned = new Map();
const cited = new Set();

// #missing-gates
if (existsSync(missingGatesFile)) {
  const lines = readFileSync(missingGatesFile, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (line.trim() === "" || line.startsWith("#")) continue;
    const cells = line.split("|").map((part) => part.trim());
    if (cells.length !== 3 || cells.some((cell) => cell === "")) {
      failures.push(`docs/tech/.missing-gates:${index + 1} needs <path> | <why> | <the row that closes it>`);
      continue;
    }
    planned.set(cells[0], cells[1]);
  }
}

if (!existsSync(file)) failures.push("docs/tech/corrections.tsv is missing");
else {
  const lines = readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim() !== "");
  const header = lines.shift()?.split("\t");
  const required = ["date", "symptom", "class", "gate", "status", "why"];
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
      if (!STATUSES.has(row.status)) {
        failures.push(`${where} status must be one of ${[...STATUSES].join(", ")}`);
      }
      if (!row.symptom) failures.push(`${where} needs a symptom`);
      if (!CLASSES.has(row.class)) {
        failures.push(`${where} class "${row.class}" is not one of ${[...CLASSES].join(", ")}`);
      }
      if (row.status === "accepted-risk") {
        if (row.gate !== "-") failures.push(`${where} accepted-risk names no gate, so its gate must be "-"`);
        if (!row.why) failures.push(`${where} accepted-risk needs a why`);
        return;
      }
      if (row.gate === "-") {
        if (row.status === "closed") failures.push(`${where} closed row needs gate as <file>#<needle>`);
        return;
      }
      const [gateFile, needle] = row.gate.split("#");
      if (!gateFile || !needle) {
        failures.push(`${where} gate must be "-" or <file>#<needle>`);
        return;
      }
      const target = path.join(root, gateFile);
      if (!existsSync(target)) {
        if (row.status === "open" && planned.has(gateFile)) {
          cited.add(gateFile);
          return;
        }
        failures.push(
          row.status === "open"
            ? `${where} gate file ${gateFile} does not exist and is not listed in docs/tech/.missing-gates`
            : `${where} closed row names gate file ${gateFile}, which does not exist`,
        );
        return;
      }
      if (!readFileSync(target, "utf8").includes(needle)) failures.push(`${where} gate ${row.gate} no longer resolves`);
    });
  }
}

for (const gatePath of planned.keys()) {
  if (existsSync(path.join(root, gatePath))) {
    failures.push(`docs/tech/.missing-gates lists ${gatePath}, which now exists; remove the row`);
  } else if (!cited.has(gatePath)) {
    failures.push(`docs/tech/.missing-gates lists ${gatePath}, which no open row cites; remove the row`);
  }
}

if (failures.length) {
  for (const failure of failures) console.error(`  FAIL  ${failure}`);
  process.exit(1);
}
console.log("corrections: every row is valid");
