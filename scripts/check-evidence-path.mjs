import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { TARGETS } from "./clean-targets.mjs";
import { EVIDENCE_DIR, TEST_RESULTS_DIR } from "./evidence-path.mjs";

const root = path.resolve(import.meta.dirname, "..");
const evidence = path.resolve(root, EVIDENCE_DIR);
const failures = [];

function fail(message) {
  failures.push(message);
}

function inside(child, parent) {
  const rel = path.relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

if (inside(evidence, path.resolve(root, TEST_RESULTS_DIR))) {
  fail(`${EVIDENCE_DIR} is inside ${TEST_RESULTS_DIR}; \`pnpm clean\` deletes that directory`);
}

for (const target of TARGETS) {
  if (inside(evidence, path.resolve(root, target))) {
    fail(`${EVIDENCE_DIR} is inside clean target ${target}; \`pnpm clean\` would delete the proof`);
  }
}

function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

for (const file of walk(path.join(root, "tests"))) {
  const rel = path.relative(root, file).split(path.sep).join("/");
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .forEach((line, index) => {
      if (!line.includes(TEST_RESULTS_DIR)) return;
      fail(`${rel}:${index + 1} writes to ${TEST_RESULTS_DIR}; point it at ${EVIDENCE_DIR}`);
    });
}

if (failures.length > 0) {
  console.error(`evidence path: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`evidence path: ${EVIDENCE_DIR} outside ${TARGETS.length} clean targets; tests name no ${TEST_RESULTS_DIR} path`);
