import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { slug } from "./lib/markdown.mjs";

const root = path.resolve(process.argv[2] ?? path.resolve(import.meta.dirname, ".."));

const scans = ["README.md", "AGENTS.md", "docs", ".dsh/skills", ".cursor/skills", ".cursor/rules", ".agents/skills"];

const checkedExtensions = new Set([".md", ".mjs", ".ts", ".tsx", ".json", ".css", ".tsv", ".sql", ".yml"]);

function walk(target) {
  const full = path.join(root, target);
  let stat;
  try {
    stat = statSync(full);
  } catch {
    return [];
  }
  if (stat.isFile()) return [full];
  return readdirSync(full).flatMap((entry) => walk(path.join(target, entry)));
}

function headings(file) {
  const text = readFileSync(file, "utf8");
  return text
    .split(/\r?\n/)
    .filter((line) => /^#{1,6}\s/.test(line))
    .map((line) => slug(line.replace(/^#{1,6}\s+/, "")));
}

const headingCache = new Map();
function anchorsOf(file) {
  if (!headingCache.has(file)) headingCache.set(file, new Set(headings(file)));
  return headingCache.get(file);
}

const failures = [];
let linkCount = 0;
let pathCount = 0;

const allowlistFile = path.join(root, "docs/.missing-paths");
const allowlist = new Map(
  readFileSync(allowlistFile, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "" && !line.startsWith("#"))
    .map((line) => line.split("|").map((part) => part.trim()))
    .map(([missing, reason]) => [missing, reason]),
);
let allowed = 0;

function missingPath(candidate, resolved, where) {
  const key = path.relative(root, resolved).split(path.sep).join("/");
  if (allowlist.has(key)) {
    allowed += 1;
    return;
  }
  failures.push(`${where} missing path ${candidate}`);
}

for (const file of scans.flatMap((entry) => walk(entry))) {
  const relative = path.relative(root, file);
  const lines = readFileSync(file, "utf8").split(/\r?\n/);

  lines.forEach((line, index) => {
    for (const match of line.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
      const target = match[1];
      if (/^(https?:|mailto:)/.test(target)) continue;
      linkCount += 1;
      const [rawPath, anchor] = target.split("#");
      const resolved = path.resolve(path.dirname(file), rawPath);
      if (!statSync(resolved, { throwIfNoEntry: false })) {
        missingPath(rawPath, resolved, `${relative}:${index + 1}`);
        continue;
      }
      if (anchor && resolved.endsWith(".md")) {
        const need = decodeURIComponent(anchor).toLowerCase();
        if (!anchorsOf(resolved).has(need)) {
          failures.push(`${relative}:${index + 1} missing anchor #${anchor} in ${rawPath}`);
        }
      }
    }

    for (const match of line.matchAll(/`([^`\s]+)`/g)) {
      const candidate = match[1];
      if (!candidate.includes("/")) continue;
      if (/[<>*{}]/.test(candidate)) continue;
      const target = candidate.split("#")[0].replace(/:\d+(?:-\d+)?$/, "");
      if (!checkedExtensions.has(path.extname(target))) continue;
      pathCount += 1;
      const fromRoot = path.resolve(root, target);
      const fromFile = path.resolve(path.dirname(file), target);
      if (!statSync(fromRoot, { throwIfNoEntry: false }) && !statSync(fromFile, { throwIfNoEntry: false })) {
        missingPath(candidate, fromRoot, `${relative}:${index + 1}`);
      }
    }

    for (const match of line.matchAll(/(?:^|[\s(`"'])([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_.-]+)+\/AGENTS\.md)\b/g)) {
      const candidate = match[1];
      pathCount += 1;
      const fromRoot = path.resolve(root, candidate);
      const fromFile = path.resolve(path.dirname(file), candidate);
      if (!statSync(fromRoot, { throwIfNoEntry: false }) && !statSync(fromFile, { throwIfNoEntry: false })) {
        missingPath(candidate, fromRoot, `${relative}:${index + 1}`);
      }
    }
  });
}

// A decision names the file it depends on in prose, so the log is read without backticks.
const decisionLog = path.join(root, "docs/decisions.tsv");
const decisionPath = /(?:^|[^A-Za-z0-9_@./-])((?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+\.[A-Za-z0-9]+)(?![A-Za-z0-9_/-])/g;
const topLevel = new Set(
  readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name),
);

for (const [index, line] of readFileSync(decisionLog, "utf8").split(/\r?\n/).entries()) {
  const ticked = [...line.matchAll(/`[^`]*`/g)].map((match) => [match.index, match.index + match[0].length]);
  for (const match of line.matchAll(decisionPath)) {
    const candidate = match[1];
    const at = match.index + match[0].indexOf(candidate);
    if (ticked.some(([start, end]) => at >= start && at < end)) continue;
    if (!checkedExtensions.has(path.extname(candidate))) continue;
    if (!topLevel.has(candidate.split("/")[0])) continue;
    pathCount += 1;
    const fromRoot = path.resolve(root, candidate);
    const fromFile = path.resolve(path.dirname(decisionLog), candidate);
    if (!statSync(fromRoot, { throwIfNoEntry: false }) && !statSync(fromFile, { throwIfNoEntry: false })) {
      missingPath(candidate, fromRoot, `docs/decisions.tsv:${index + 1}`);
    }
  }
}

for (const [key] of allowlist) {
  if (statSync(path.join(root, key), { throwIfNoEntry: false })) {
    failures.push(`docs/.missing-paths lists ${key}, which now exists; remove the row`);
  }
}

console.log(`docs: ${linkCount} links, ${pathCount} paths, ${allowed} allowed-missing, ${failures.length} broken`);
for (const failure of failures) console.log(`  ${failure}`);
process.exit(failures.length === 0 ? 0 : 1);
