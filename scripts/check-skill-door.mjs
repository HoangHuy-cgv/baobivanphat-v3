import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const procedureRel = ".agents/skills/verify-baobivanphat-v3/SKILL.md"; // verify-baobivanphat-v3

function fail(message) {
  console.error(`skill door: ${message}`);
  process.exit(1);
}

function text(rel) {
  const full = path.join(root, rel);
  if (!statSync(full, { throwIfNoEntry: false })) fail(`${rel} is missing`);
  return readFileSync(full, "utf8");
}

function field(source, key) {
  const match = source.match(new RegExp(`^${key}: "?([^"\\n]+)"?$`, "m"));
  return match?.[1] ?? "";
}

const procedure = text(procedureRel);
const procedureName = field(procedure, "name");
const procedureDescription = field(procedure, "description");

if (procedureName !== "verify-baobivanphat-v3" || procedureDescription === "") {
  fail(`${procedureRel} has no usable name and description`);
}

for (const heading of ["## Launch", "## Doctor", "## Drive", "## Evidence", "## Cleanup"]) {
  if (!procedure.includes(heading)) fail(`${procedureRel} is missing ${heading}`);
}
if (!procedure.includes("docs/features/README.md")) {
  fail(`${procedureRel} does not use docs/features/README.md as the feature map`);
}

console.log("skill door: verified .agents/skills/verify-baobivanphat-v3");
