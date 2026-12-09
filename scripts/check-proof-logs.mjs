import { readdirSync, statSync } from "node:fs";
import path from "node:path";

// Proof-log gate: real command output is saved outside the repo (local
// artifacts or CI runs), never as committed `.log` files under `docs/proof/`.
// A summary is not a log, and a log is not proof. Any `*.log` file anywhere
// under `docs/proof/` fails this gate.
// Run: node scripts/check-proof-logs.mjs [repo-root].

const root = path.resolve(
  process.argv[2] ?? path.join(import.meta.dirname, ".."),
);
const proofDir = path.join(root, "docs", "proof");

function walk(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const logs = walk(proofDir).filter((file) => file.endsWith(".log"));

if (logs.length > 0) {
  console.error(
    `proof-logs: ${logs.length} committed .log file(s) under docs/proof/`,
  );
  for (const file of logs.sort())
    console.error(`  ${path.relative(root, file)}`);
  console.error(
    "proof-logs: save real command output outside the repo; docs/proof/ keeps summaries, not logs",
  );
  process.exit(1);
}

console.log("proof-logs: no .log files under docs/proof/");
