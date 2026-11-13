import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const sidePort = /\b517[4-9]\b|\b5199\b/;

function text(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

function fail(message) {
  console.error(`dev port: ${message}`);
  process.exit(1);
}

if (!text("scripts/run-e2e.mjs").includes("e2e refuses port 5173")) {
  fail("scripts/run-e2e.mjs no longer refuses port 5173");
}
if (!text("scripts/verify-acceptance.mjs").includes("verify refuses port 5173")) {
  fail("scripts/verify-acceptance.mjs no longer refuses port 5173");
}

function walk(rel) {
  const full = path.join(root, rel);
  if (!statSync(full, { throwIfNoEntry: false })) return [];
  const stat = statSync(full);
  if (stat.isFile()) return [rel];
  return readdirSync(full).flatMap((entry) => walk(path.join(rel, entry)));
}

const hits = [];
for (const rel of ["AGENTS.md", "docs", ".agents/skills"].flatMap((rel) => walk(rel))) {
  if (!rel.endsWith(".md") && !rel.endsWith(".tsv")) continue;
  text(rel)
    .split(/\r?\n/)
    .forEach((line, index) => {
      if (sidePort.test(line)) hits.push(`${rel}:${index + 1}`);
    });
}

if (hits.length > 0) {
  fail(`side ports are not instructions\n${hits.join("\n")}`);
}

console.log("dev port: app is 5173; e2e and verify refuse it");
