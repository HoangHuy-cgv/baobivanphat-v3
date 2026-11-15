import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const policy = path.resolve(root, process.argv[2] ?? "AGENTS.md");
const lines = readFileSync(policy, "utf8").split(/\r?\n/);

const failures = [];

function fail(message) {
  failures.push(message);
}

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

const byName = new Map();
function findByName(name) {
  if (byName.size === 0) {
    for (const rel of walk(".")) {
      const base = path.basename(rel);
      if (!byName.has(base)) byName.set(base, []);
      byName.get(base).push(rel);
    }
  }
  return byName.get(name) ?? [];
}

function fileLines(rel) {
  return readFileSync(path.join(root, rel), "utf8").split(/\r?\n/);
}

const header = lines.findIndex((line) => line.trim() === "| Rule | Checked at |");
if (header === -1) {
  fail("AGENTS.md has no §2 table header `| Rule | Checked at |`");
}

const rows = [];
for (let index = header + 2; header !== -1 && index < lines.length; index += 1) {
  if (!lines[index].startsWith("|")) break;
  rows.push({ at: index + 1, text: lines[index] });
}
if (header !== -1 && rows.length === 0) fail("AGENTS.md §2 table has no rows");

let citations = 0;
for (const row of rows) {
  const cells = row.text.split("|").slice(1, -1);
  const rule = (cells[0] ?? "").trim();
  const checkedAt = (cells[1] ?? "").trim();
  if (rule === "" || checkedAt === "") {
    fail(`AGENTS.md:${row.at} row has an empty cell`);
    continue;
  }

  const tokens = [...checkedAt.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
  if (tokens.length === 0) {
    fail(`AGENTS.md:${row.at} names no check`);
    continue;
  }

  for (const token of tokens) {
    if (token.includes(" ")) continue;
    const hash = token.indexOf("#");
    if (hash < 0) continue;
    const head = token.slice(0, hash);
    const needle = token.slice(hash + 1);
    const anchored = /^(.*):(\d+)(?:-(\d+))?$/.exec(head);
    const target = anchored ? anchored[1] : head;
    const first = anchored ? Number(anchored[2]) : null;
    const last = anchored ? Number(anchored[3] ?? anchored[2]) : null;

    let rel = target;
    if (!statSync(path.join(root, rel), { throwIfNoEntry: false })) {
      if (target.includes("/")) {
        fail(`AGENTS.md:${row.at} names ${token}, which does not resolve`);
        continue;
      }
      const matches = findByName(target);
      if (matches.length !== 1) {
        fail(
          `AGENTS.md:${row.at} names ${token}, which matches ${matches.length} files by basename`,
        );
        continue;
      }
      rel = matches[0];
    }

    if (needle.trim() === "") {
      fail(`AGENTS.md:${row.at} names ${token} without a #anchor text check`);
      continue;
    }
    citations += 1;
    if (first === null) {
      const text = fileLines(rel).join("\n");
      if (!text.includes(needle)) {
        fail(`AGENTS.md:${row.at} names ${token}, but ${rel} does not contain "${needle}"`);
      }
      continue;
    }
    const linesOfTarget = fileLines(rel);
    if (first < 1 || last > linesOfTarget.length || first > last) {
      fail(`AGENTS.md:${row.at} names ${token}; ${rel} has ${linesOfTarget.length} lines`);
      continue;
    }
    const slice = linesOfTarget.slice(first - 1, last).join("\n");
    if (!slice.includes(needle)) {
      fail(`AGENTS.md:${row.at} names ${token}, but ${rel}:${first}-${last} does not contain "${needle}"`);
    }
  }
}

if (failures.length > 0) {
  console.error(`policy: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`policy: ${rows.length} rows, ${citations} line citations, 0 broken`);
