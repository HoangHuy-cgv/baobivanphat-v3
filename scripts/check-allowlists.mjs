import { readFileSync } from "node:fs";
import path from "node:path";

import { parseAllowlist } from "./lib/allowlist.mjs";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const files = ["scripts/line-budget.allow.tsv", "docs/business/glossary-allowlist.tsv"];

const problems = [];
const counts = [];
for (const relative of files) {
  let text;
  try {
    text = readFileSync(path.join(root, relative), "utf8");
  } catch {
    problems.push(`${relative}: cannot read the allowlist`);
    continue;
  }
  const parsed = parseAllowlist(text);
  counts.push(`${relative} ${parsed.rows.length} rows`);
  for (const problem of parsed.problems) problems.push(`${relative} ${problem}`);
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(`\nallowlist format failed: ${problems.length} problem(s)`);
  process.exit(1);
}

console.log(`allowlist format ok: ${counts.join(", ")}`);
