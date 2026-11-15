import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const gates = path.resolve(root, process.argv[2] ?? "docs/tech/gates.md");

const failures = [];
const fail = (message) => failures.push(message);

const SKIP = new Set(["node_modules", ".git", ".cloudflare", ".audit", "test-results", ".wrangler"]);

function walk(rel) {
  const full = path.join(root, rel);
  let entries;
  try {
    entries = readdirSync(full, { withFileTypes: true });
  } catch {
    return [];
  }
  return entries.flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const child = path.join(rel, entry.name);
    return entry.isDirectory() ? walk(child) : [child];
  });
}

let byName = null;
function findByName(name) {
  if (byName === null) {
    byName = new Map();
    for (const rel of walk(".")) {
      const base = path.basename(rel);
      if (!byName.has(base)) byName.set(base, []);
      byName.get(base).push(rel);
    }
  }
  return byName.get(name) ?? [];
}

const cache = new Map();
const linesOf = (rel) => {
  if (!cache.has(rel)) cache.set(rel, readFileSync(path.join(root, rel), "utf8").split(/\r?\n/));
  return cache.get(rel);
};

const lines = readFileSync(gates, "utf8").split(/\r?\n/);
const header = lines.findIndex((line) => line.trim() === "| Rule | Checked at |");
if (header === -1) fail("docs/tech/gates.md has no `| Rule | Checked at |` header");

const rows = [];
for (let index = header + 2; header !== -1 && index < lines.length && lines[index].startsWith("|"); index += 1) {
  const cells = lines[index].split("|").slice(1, -1);
  const rule = (cells[0] ?? "").trim();
  const citations = (cells[1] ?? "").trim();
  if (rule === "" || citations === "") {
    fail(`docs/tech/gates.md:${index + 1} row has an empty cell`);
    continue;
  }
  rows.push({ at: index + 1, rule, citations });
}
if (header !== -1 && rows.length === 0) fail("docs/tech/gates.md has no rows");

let citations = 0;
for (const row of rows) {
  const tokens = [...row.citations.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  if (tokens.length === 0) {
    fail(`docs/tech/gates.md:${row.at} names no check`);
    continue;
  }

  for (const token of tokens) {
    if (token.includes(" ")) continue;
    const hash = token.indexOf("#");
    if (hash < 0) continue;
    const head = token.slice(0, hash);
    const needle = token.slice(hash + 1);
    if (needle.trim() === "") {
      fail(`docs/tech/gates.md:${row.at} names ${token} without a #needle`);
      continue;
    }
    const anchored = /^(.*):(\d+)(?:-(\d+))?$/.exec(head);
    const target = anchored ? anchored[1] : head;
    const first = anchored ? Number(anchored[2]) : null;
    const last = anchored ? Number(anchored[3] ?? anchored[2]) : null;

    let rel = target;
    if (!statSync(path.join(root, rel), { throwIfNoEntry: false })) {
      if (target.includes("/")) {
        fail(`docs/tech/gates.md:${row.at} names ${token}, which does not resolve`);
        continue;
      }
      const matches = findByName(target);
      if (matches.length !== 1) {
        fail(`docs/tech/gates.md:${row.at} names ${token}, which matches ${matches.length} files by basename`);
        continue;
      }
      rel = matches[0];
    }

    citations += 1;
    if (first === null) {
      if (!linesOf(rel).join("\n").includes(needle)) {
        fail(`docs/tech/gates.md:${row.at} names ${token}, but ${rel} does not contain "${needle}"`);
      }
      continue;
    }
    const target_lines = linesOf(rel);
    if (first < 1 || last > target_lines.length || first > last) {
      fail(`docs/tech/gates.md:${row.at} names ${token}; ${rel} has ${target_lines.length} lines`);
      continue;
    }
    if (!target_lines.slice(first - 1, last).join("\n").includes(needle)) {
      fail(`docs/tech/gates.md:${row.at} names ${token}, but ${rel}:${first}-${last} does not contain "${needle}"`);
    }
  }
}

if (failures.length > 0) {
  console.error(`policy: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`policy: ${rows.length} rules, ${citations} citations, 0 broken`);
