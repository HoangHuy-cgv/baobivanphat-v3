import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(
  process.argv[2] ?? path.join(import.meta.dirname, ".."),
);
const TARGETS = ["src", "app", "api", "tests"];
const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"]);
const STYLE_EXTENSIONS = new Set([".css"]);
const SKIP = new Set([
  "node_modules",
  ".git",
  ".cloudflare",
  ".audit",
  "test-results",
  ".wrangler",
]);

const ALLOWED_REASONS = [
  {
    name: "a legal header",
    test: (comment) =>
      LEGAL.some((pattern) => pattern.test(comment.value.trim())),
  },
  {
    name: "a JSDoc contract on an exported declaration",
    test: isJsDocOnExport,
  },
  {
    name: "prettier-ignore or a lint/type suppression with a reason and an expiry date (until YYYY-MM-DD)",
    test: isJustifiedSuppression,
  },
  {
    name: "an issue link explaining the constraint",
    test: (comment) => ISSUE_LINK.test(comment.value),
  },
];

const LEGAL = [
  /^#!\/usr\/bin\/env\s+\w+$/,
  /^SPDX-License-Identifier:/,
  /^@license\b/,
  /^Copyright\s+(?:\(c\)\s*)?\d{4}/i,
];
const ISSUE_LINK =
  /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/(?:issues|discussions|pull)\/\d+/;
const JUSTIFIED_ESLINT =
  /^eslint-disable(?:-next-line|-line)?\b[\s\S]*?\s--\s+\S[\s\S]{9,}/;
const JUSTIFIED_TYPESCRIPT =
  /^@ts-expect-error\b[\s\S]*?(?:--|:)\s+\S[\s\S]{9,}/;

// Suppressions rot: every new eslint-disable* / @ts-expect-error carries an
// expiry date (`until YYYY-MM-DD`). An expired suppression fails the same way
// a missing one does — remove it or renew it with a fresh reason and date.
function parseExpiry(body) {
  const match = /\buntil\s+(\d{4})-(\d{2})-(\d{2})\b/.exec(body);
  if (!match) return { ok: false, why: "no expiry date (until YYYY-MM-DD)" };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 ||
    month > 12 ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return { ok: false, why: "a malformed expiry date" };
  const now = new Date();
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  if (date.getTime() < today) return { ok: false, why: "an expired date" };
  return { ok: true };
}

function isJustifiedSuppression(comment) {
  const body = comment.value.trim();
  if (body === "prettier-ignore") return true;
  const justified =
    JUSTIFIED_ESLINT.test(body) || JUSTIFIED_TYPESCRIPT.test(body);
  if (!justified) return false;
  return parseExpiry(body).ok;
}

function isJsDocOnExport(comment, source) {
  if (comment.style !== "block" || !comment.value.startsWith("*")) return false;
  return /^\s*export\b/.test(nextCodeLine(source, comment.end));
}

function nextCodeLine(source, end) {
  let at = source.indexOf("\n", end);
  at = at === -1 ? source.length : at + 1;
  while (at < source.length) {
    const stop = source.indexOf("\n", at);
    const line = source.slice(at, stop === -1 ? source.length : stop);
    if (line.trim() !== "") return line;
    at = stop === -1 ? source.length : stop + 1;
  }
  return "";
}

function walk(rel, acc = []) {
  let entries;
  try {
    entries = readdirSync(path.join(root, rel), { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    if (SKIP.has(entry.name)) continue;
    const child = path.posix.join(rel, entry.name);
    if (entry.isDirectory()) walk(child, acc);
    else acc.push(child);
  }
  return acc;
}

const files = TARGETS.flatMap((target) => walk(target)).filter((file) => {
  const ext = path.extname(file);
  return CODE_EXTENSIONS.has(ext) || STYLE_EXTENSIONS.has(ext);
});

const REGEX_PREFIX = new Set([
  "",
  "(",
  "[",
  "{",
  ",",
  ";",
  ":",
  "=",
  "!",
  "&",
  "|",
  "?",
  "+",
  "-",
  "*",
  "%",
  "^",
  "~",
  "<",
  ">",
]);

function codeComments(source) {
  const found = [];
  const interpolations = [];
  let index = 0;
  let line = 1;
  let mode = "code";
  let previous = "";
  const take = (count) => {
    for (let step = 0; step < count; step += 1)
      if (source[index + step] === "\n") line += 1;
    index += count;
  };
  while (index < source.length) {
    const char = source[index];
    if (mode === "code") {
      if (char === "/" && source[index + 1] === "/") {
        let end = index + 2;
        while (end < source.length && source[end] !== "\n") end += 1;
        found.push({
          value: source.slice(index + 2, end),
          line,
          start: index,
          end,
          style: "line",
        });
        take(end - index);
        continue;
      }
      if (char === "/" && source[index + 1] === "*") {
        let end = index + 2;
        while (
          end < source.length &&
          !(source[end] === "*" && source[end + 1] === "/")
        )
          end += 1;
        found.push({
          value: source.slice(index + 2, end),
          line,
          start: index,
          end: Math.min(end + 2, source.length),
          style: "block",
        });
        take(Math.min(end + 2, source.length) - index);
        continue;
      }
      if (char === "'" || char === '"') {
        mode = char;
        take(1);
        continue;
      }
      if (char === "`") {
        mode = "template";
        take(1);
        continue;
      }
      if (char === "/" && REGEX_PREFIX.has(previous)) {
        let cursor = index + 1;
        let inClass = false;
        while (cursor < source.length) {
          const token = source[cursor];
          if (token === "\\") {
            cursor += 2;
            continue;
          }
          if (token === "[") inClass = true;
          else if (token === "]") inClass = false;
          else if (token === "/" && !inClass) {
            cursor += 1;
            while (cursor < source.length && /[a-z]/i.test(source[cursor]))
              cursor += 1;
            break;
          } else if (token === "\n") break;
          cursor += 1;
        }
        take(cursor - index);
        continue;
      }
      if (char === "}" && interpolations.length > 0) {
        const top = interpolations[interpolations.length - 1];
        if (top.depth === 0) {
          interpolations.pop();
          mode = "template";
          take(1);
          continue;
        }
        top.depth -= 1;
      } else if (char === "{" && interpolations.length > 0) {
        interpolations[interpolations.length - 1].depth += 1;
      }
      if (!/\s/.test(char)) previous = char;
      take(1);
      continue;
    }
    if (mode === "template") {
      if (char === "\\") {
        take(2);
        continue;
      }
      if (char === "`") {
        mode = "code";
        previous = "`";
        take(1);
        continue;
      }
      if (char === "$" && source[index + 1] === "{") {
        interpolations.push({ depth: 0 });
        mode = "code";
        previous = "{";
        take(2);
        continue;
      }
      take(1);
      continue;
    }
    if (char === "\\") {
      take(2);
      continue;
    }
    if (char === mode) {
      mode = "code";
      previous = char;
    }
    take(1);
  }
  return found;
}

function styleComments(source) {
  const found = [];
  let index = 0;
  let line = 1;
  while (index < source.length) {
    if (source[index] === "/" && source[index + 1] === "*") {
      let end = index + 2;
      while (
        end < source.length &&
        !(source[end] === "*" && source[end + 1] === "/")
      )
        end += 1;
      found.push({
        value: source.slice(index + 2, end),
        line,
        start: index,
        end: Math.min(end + 2, source.length),
        style: "block",
      });
      for (let step = index; step < end; step += 1)
        if (source[step] === "\n") line += 1;
      index = Math.min(end + 2, source.length);
      continue;
    }
    if (source[index] === "\n") line += 1;
    index += 1;
  }
  return found;
}

let failures = 0;
for (const file of files) {
  const source = readFileSync(path.join(root, file), "utf8");
  const comments = STYLE_EXTENSIONS.has(path.extname(file))
    ? styleComments(source)
    : codeComments(source);
  const offending = comments.filter(
    (comment) =>
      !ALLOWED_REASONS.some((reason) => reason.test(comment, source)),
  );
  failures += offending.length;
  for (const comment of offending) {
    console.error(
      `  ${file}:${comment.line}: ${comment.value.trim().split("\n")[0].slice(0, 90)}`,
    );
  }
}

if (failures > 0) {
  console.error(
    `comments: ${failures} comment(s) with no allowed reason. Delete the comment or give it one of these:`,
  );
  for (const reason of ALLOWED_REASONS) console.error(`  - ${reason.name}`);
  process.exit(1);
}
console.log(
  `comments: ${files.length} files, every comment is one of ${ALLOWED_REASONS.length} allowed reasons`,
);
