import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const procedureRel = ".cursor/skills/verify-baobivanphat-v3/SKILL.md";
const doorRel = ".dsh/skills/verify-baobivanphat-v3.md";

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
const door = text(doorRel);
const procedureName = field(procedure, "name");
const procedureDescription = field(procedure, "description");

if (procedureName !== "verify-baobivanphat-v3" || procedureDescription === "") {
  fail(`${procedureRel} has no usable name and description`);
}
if (field(door, "name") !== procedureName || field(door, "description") !== procedureDescription) {
  fail(`${doorRel} name or description differs from ${procedureRel}`);
}

const doorBody = door.split(/^---\s*$/m).slice(2).join("---").replaceAll("\r\n", "\n").trim();
const doorLink = `../../${procedureRel}`;
const expectedBody = [
  "# Verify Bao Bì Vạn Phát v3",
  "",
  `Read [the procedure](${doorLink}) and follow it, including every reference it links.`,
].join("\n");
if (doorBody !== expectedBody) fail(`${doorRel} body is not the door sentence`);

for (const heading of ["## Launch", "## Doctor", "## Drive", "## Evidence", "## Cleanup"]) {
  if (!procedure.includes(heading)) fail(`${procedureRel} is missing ${heading}`);
}
if (!procedure.includes("docs/features/README.md")) {
  fail(`${procedureRel} does not use docs/features/README.md as the feature map`);
}

const forkedMap = path.join(root, ".cursor/skills/verify-baobivanphat-v3/features/README.md");
if (statSync(forkedMap, { throwIfNoEntry: false })) {
  fail("the feature map belongs in docs/features/README.md");
}

console.log("skill door: one procedure, DSH names that file");
