import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const policy = path.resolve(root, process.argv[2] ?? "AGENTS.md");
const gates = path.resolve(root, process.argv[3] ?? "docs/tech/gates.md");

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

const cache = new Map();
function fileLines(rel) {
  if (!cache.has(rel)) cache.set(rel, readFileSync(path.join(root, rel), "utf8").split(/\r?\n/));
  return cache.get(rel);
}

function tableRows(file, headerText, where) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const header = lines.findIndex((line) => line.trim() === headerText);
  if (header === -1) {
    fail(`${where} has no table header \`${headerText}\``);
    return [];
  }
  const rows = [];
  for (let index = header + 2; index < lines.length && lines[index].startsWith("|"); index += 1) {
    const cells = lines[index].split("|").slice(1, -1);
    const rule = (cells[0] ?? "").trim();
    const second = (cells[1] ?? "").trim();
    if (rule === "" || second === "") {
      fail(`${where}:${index + 1} row has an empty cell`);
      continue;
    }
    rows.push({ at: index + 1, rule, second });
  }
  if (rows.length === 0) fail(`${where} has no rows under ${headerText}`);
  return rows;
}

const policyRows = tableRows(policy, "| Rule | Gate |", "AGENTS.md §2");
const gateRows = tableRows(gates, "| Rule | Checked at |", "docs/tech/gates.md");

const policyByRule = new Map(policyRows.map((row) => [row.rule, row]));
const gateByRule = new Map(gateRows.map((row) => [row.rule, row]));

let citations = 0;
for (const row of gateRows) {
  if (!policyByRule.has(row.rule)) {
    fail(`docs/tech/gates.md:${row.at} proves a rule that AGENTS.md §2 does not state: "${row.rule}"`);
    continue;
  }
  const tokens = [...row.second.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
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
      if (!fileLines(rel).join("\n").includes(needle)) {
        fail(`docs/tech/gates.md:${row.at} names ${token}, but ${rel} does not contain "${needle}"`);
      }
      continue;
    }
    const linesOfTarget = fileLines(rel);
    if (first < 1 || last > linesOfTarget.length || first > last) {
      fail(`docs/tech/gates.md:${row.at} names ${token}; ${rel} has ${linesOfTarget.length} lines`);
      continue;
    }
    if (!linesOfTarget.slice(first - 1, last).join("\n").includes(needle)) {
      fail(`docs/tech/gates.md:${row.at} names ${token}, but ${rel}:${first}-${last} does not contain "${needle}"`);
    }
  }
}

for (const row of policyRows) {
  const gateRow = gateByRule.get(row.rule);
  if (gateRow === undefined) {
    fail(`AGENTS.md:${row.at} states a rule with no evidence row in docs/tech/gates.md: "${row.rule}"`);
    continue;
  }
  const named = [...row.second.matchAll(/`([^`\s]+)`/g)].map((match) => match[1]);
  if (named.length === 0) {
    fail(`AGENTS.md:${row.at} names no gate`);
    continue;
  }
  const cited = [
    ...new Set(
      [...gateRow.second.matchAll(/`([^`]+)`/g)]
        .map((match) => match[1].split("#")[0].replace(/:\d+(?:-\d+)?$/, ""))
        .filter((token) => (token.includes("/") || token.includes(".")) && !token.includes(" ")),
    ),
  ];
  for (const script of named) {
    if (!cited.includes(script)) {
      fail(`AGENTS.md:${row.at} names ${script}, which docs/tech/gates.md does not cite for this rule`);
    }
  }
  for (const script of cited) {
    if (!named.includes(script)) {
      fail(`docs/tech/gates.md:${gateRow.at} cites ${script}, which AGENTS.md:${row.at} does not name`);
    }
  }
}

if (failures.length > 0) {
  console.error(`policy: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(`policy: ${policyRows.length} rules, ${gateRows.length} evidence rows, ${citations} citations, 0 broken`);
