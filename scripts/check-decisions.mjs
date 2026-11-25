import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const file = path.join(root, "docs", "decisions.tsv");
const MAX_WORDS = 60;
const COLUMNS = ["id", "date", "kind", "decision", "refs", "author"];
const failures = [];

const lines = readFileSync(file, "utf8")
  .split(/\r?\n/)
  .filter((line) => line.trim() !== "");
const header = lines.shift()?.split("\t");
if (!header || header.join("\t") !== COLUMNS.join("\t")) {
  console.error(`decisions: header must be ${COLUMNS.join("\\t")}`);
  process.exit(1);
}

const seen = new Set();
const ids = new Set();
for (const [index, line] of lines.entries()) {
  const where = `docs/decisions.tsv:${index + 2}`;
  const cells = line.split("\t");
  if (cells.length !== COLUMNS.length) {
    failures.push(`${where}: ${cells.length} cells, expected ${COLUMNS.length}`);
    continue;
  }
  const [id, date, kind, decision, refs, author] = cells;
  if (seen.has(id)) failures.push(`${where}: duplicate id "${id}"`);
  seen.add(id);
  ids.add(id);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    failures.push(`${where} ${id}: date "${date}" is not YYYY-MM-DD`);
  }
  if (kind.trim() === "") failures.push(`${where} ${id}: kind is empty`);
  if (author.trim() === "") failures.push(`${where} ${id}: author is empty`);
  if (decision.trim() === "") {
    failures.push(`${where} ${id}: decision is empty`);
  } else {
    const words = decision.trim().split(/\s+/).length;
    if (words > MAX_WORDS) {
      failures.push(
        `${where} ${id}: ${words} words. Keep the decision and its why under ${MAX_WORDS}; the owning doc holds the detail`,
      );
    }
  }
  const refs_ = refs.split(";").map((ref) => ref.trim()).filter(Boolean);
  if (refs_.length === 0) failures.push(`${where} ${id}: names no owning doc or check`);
  for (const ref of refs_) {
    if (!existsSync(path.join(root, ref))) {
      failures.push(`${where} ${id}: ref "${ref}" does not exist`);
    }
  }
}

const CITATION = /\bv3-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\b/g;
const cited = [];
for (const dir of ["docs", ".agents"]) {
  if (!existsSync(path.join(root, dir))) continue;
  for (const entry of readdirSync(path.join(root, dir), { recursive: true })) {
    const rel = String(entry).replaceAll("\\", "/");
    if (!/\.(md|ts|tsx|mjs)$/.test(rel)) continue;
    cited.push(`${dir}/${rel}`);
  }
}
for (const name of readdirSync(root)) {
  if (name.endsWith(".md")) cited.push(name);
}
for (const rel of cited) {
  if (rel === "docs/decisions.tsv") continue;
  const lines_ = readFileSync(path.join(root, rel), "utf8").split(/\r?\n/);
  for (const [index, line] of lines_.entries()) {
    for (const match of line.matchAll(CITATION)) {
      if (ids.has(match[0])) continue;
      failures.push(
        `${rel}:${index + 1}: cites "${match[0]}", which has no row in docs/decisions.tsv`,
      );
    }
  }
}

if (lines.length === 0) failures.push("docs/decisions.tsv has no rows");

if (failures.length > 0) {
  console.error(`decisions: ${failures.length} broken`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

const longest = Math.max(...lines.map((line) => line.split("\t")[3].trim().split(/\s+/).length));
console.log(`decisions: ${lines.length} rows, longest decision ${longest} words`);
