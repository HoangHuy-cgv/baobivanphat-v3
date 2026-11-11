import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const LIMIT = 400;
const EXTENSIONS = new Set([".ts", ".tsx", ".mjs", ".js"]);
const SKIP = new Set(["node_modules", ".git", ".cloudflare", ".audit", "test-results", "dist"]);

function walk(rel) {
  const full = path.join(root, rel);
  let stat;
  try {
    stat = statSync(full);
  } catch {
    return [];
  }
  if (stat.isFile()) return [rel];
  return readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    return walk(path.join(rel, entry.name));
  });
}

const scopes = ["app", "api", "scripts"];
const files = scopes.flatMap((scope) => walk(scope));
const failures = [];
let checked = 0;

for (const rel of files) {
  if (!EXTENSIONS.has(path.extname(rel))) continue;
  checked += 1;
  const lines = readFileSync(path.join(root, rel), "utf8").split(/\r?\n/).length;
  if (lines > LIMIT) failures.push(`${rel} has ${lines} lines, limit ${LIMIT}`);
}

if (failures.length > 0) {
  console.error(`size: ${failures.length} file(s) over ${LIMIT} lines`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`size: ${checked} files, none over ${LIMIT} lines`);
