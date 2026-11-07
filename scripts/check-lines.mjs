import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

import { parseAllowlist } from "./lib/allowlist.mjs";

const root = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, ".."));
const modulesDirectory = path.join(root, "src", "modules");
const allowFile = path.join(root, "scripts", "line-budget.allow.tsv");
const LIMIT = { file: 800, component: 300, function: 120 };
const BUDGET = 0;

const blank = (source) => {
  let out = "";
  let quote = null;
  let block = false;
  let comment = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    const next = source[i + 1];
    if (comment) {
      if (char === "\n") {
        comment = false;
        out += char;
      } else out += " ";
      continue;
    }
    if (block) {
      if (char === "*" && next === "/") {
        block = false;
        out += "  ";
        i += 1;
        continue;
      }
      out += char === "\n" ? char : " ";
      continue;
    }
    if (quote) {
      if (char === "\\") {
        out += "  ";
        i += 1;
        continue;
      }
      if (char === quote) quote = null;
      out += char === "\n" ? char : " ";
      continue;
    }
    if (char === "/" && next === "/") {
      comment = true;
      out += "  ";
      i += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      block = true;
      out += "  ";
      i += 1;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      out += " ";
      continue;
    }
    out += char;
  }
  return out;
};

const DECLARATION = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/;
const ASSIGNMENT =
  /^\s*(?:export\s+)?(?:const|let)\s+([A-Za-z_$][\w$]*)\s*(?::[^=]*)?=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*(?::[^=]*)?=>|[A-Za-z_$][\w$]*\s*=>)/;

function bodyStart(plain, offset) {
  const paren = plain.indexOf("(", offset);
  const arrow = plain.indexOf("=>", offset);
  if (paren < 0 && arrow < 0) return -1;
  if (paren >= 0 && (arrow < 0 || paren < arrow)) {
    let depth = 0;
    for (let cursor = paren; cursor < plain.length; cursor += 1) {
      if (plain[cursor] === "(") depth += 1;
      if (plain[cursor] === ")") {
        depth -= 1;
        if (depth === 0) return plain.indexOf("{", cursor);
      }
    }
    return -1;
  }
  return plain.indexOf("{", arrow);
}

function spans(source) {
  const lines = source.split("\n");
  if (lines.at(-1) === "") lines.pop();
  const plain = blank(source);
  const plainLines = plain.split("\n");
  const found = [];
  for (let index = 0; index < plainLines.length; index += 1) {
    const match = plainLines[index].match(DECLARATION) ?? plainLines[index].match(ASSIGNMENT);
    if (!match) continue;
    let offset = 0;
    for (let earlier = 0; earlier < index; earlier += 1) offset += plainLines[earlier].length + 1;
    const open = bodyStart(plain, offset);
    if (open < 0) continue;
    let depth = 0;
    let close = -1;
    for (let cursor = open; cursor < plain.length; cursor += 1) {
      if (plain[cursor] === "{") depth += 1;
      if (plain[cursor] === "}") {
        depth -= 1;
        if (depth === 0) {
          close = cursor;
          break;
        }
      }
    }
    if (close < 0) return { found, broken: match[1] };
    const startLine = plain.slice(0, offset).split("\n").length;
    const endLine = plain.slice(0, close).split("\n").length;
    const name = match[1];
    found.push({
      name,
      start: startLine,
      end: endLine + 1,
      lines: endLine + 1 - startLine + 1,
      component: /^[A-Z]/.test(name) && /<\/?[A-Za-z]/.test(source.slice(open, close)),
    });
  }
  return { found, broken: null, total: lines.length };
}

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await collect(full)));
    else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) files.push(full);
  }
  return files;
}

const readAllow = async () => {
  if (!existsSync(allowFile)) return [];
  const { rows } = parseAllowlist(await readFile(allowFile, "utf8"));
  return rows.map((row) => ({
    file: row.entry.replaceAll("\\", "/"),
    expires: row.expires,
    owner: row.owner,
  }));
};

const today = new Date().toISOString().slice(0, 10);
const allow = await readAllow();
const allowed = new Map(allow.map((row) => [row.file, row]));
const problems = [];
const seen = new Set();
const files = (await collect(modulesDirectory)).sort();

for (const file of files) {
  const relative = path.relative(root, file).replaceAll("\\", "/");
  const source = await readFile(file, "utf8");
  const measured = spans(source);
  const size = measured.total ?? source.split("\n").length;
  const entry = allowed.get(relative);
  if (entry) seen.add(relative);
  const violations = [];
  if (measured.broken) violations.push(`C3 unparsed block ${measured.broken}`);
  if (size > LIMIT.file) violations.push(`C1 ${size} lines, limit ${LIMIT.file}`);
  for (const block of measured.found) {
    const limit = block.component ? LIMIT.component : LIMIT.function;
    if (block.lines > limit) {
      violations.push(
        `${block.component ? "C2" : "C3"} ${block.component ? "component" : "function"} ${block.name} ${block.lines} lines at ${block.start}, limit ${limit}`,
      );
    }
  }
  if (violations.length === 0) {
    if (entry && size <= LIMIT.file) problems.push(`${relative} is under the limit; remove its allowlist row`);
    continue;
  }
  if (entry) {
    if (entry.expires < today) problems.push(`${relative} allowlist row expired on ${entry.expires}`);
    continue;
  }
  problems.push(`${relative}  ${violations.join("; ")}`);
}

for (const row of allow) {
  if (!files.some((file) => path.relative(root, file).replaceAll("\\", "/") === row.file)) {
    problems.push(`${row.file} allowlist row points at no file`);
  }
}
if (allow.length > BUDGET) problems.push(`allowlist holds ${allow.length} rows, budget ${BUDGET}`);

if (problems.length > 0) {
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(`\nline budget failed: ${problems.length} problem(s), allowlist ${allow.length}/${BUDGET}`);
  process.exit(1);
}

console.log(
  `line budget ok: ${files.length} files, limits file ${LIMIT.file} component ${LIMIT.component} function ${LIMIT.function}, allowlist ${allow.length}/${BUDGET}`,
);
