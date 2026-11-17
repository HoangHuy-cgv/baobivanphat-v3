import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const fix = process.argv.includes("--fix");
const TARGETS = ["src", "app", "api", "tests", "scripts"];
const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"]);
const STYLE_EXTENSIONS = new Set([".css"]);
const SKIP = new Set(["node_modules", ".git", ".cloudflare", ".audit", "test-results", ".wrangler"]);

const ALLOWED = [
  /^#!\/usr\/bin\/env\s+\w+$/,
  /^#[-a-z0-9.]+$/,
  /^eslint-disable(?:-next-line|-line)?\b/,
  /^@ts-expect-error\b/,
  /^@ts-nocheck\b/,
  /^@ts-ignore\b/,
  /^@generated\b/,
  /^<reference\b/,
  /(?:^|\s)@license\b/,
  /^SPDX-License-Identifier:/,
];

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

const REGEX_PREFIX = new Set(["", "(", "[", "{", ",", ";", ":", "=", "!", "&", "|", "?", "+", "-", "*", "%", "^", "~", "<", ">"]);

function codeComments(source) {
  const found = [];
  const interpolations = [];
  let index = 0;
  let line = 1;
  let mode = "code";
  let previous = "";
  const take = (count) => {
    for (let step = 0; step < count; step += 1) if (source[index + step] === "\n") line += 1;
    index += count;
  };
  while (index < source.length) {
    const char = source[index];
    if (mode === "code") {
      if (char === "/" && source[index + 1] === "/") {
        let end = index + 2;
        while (end < source.length && source[end] !== "\n") end += 1;
        found.push({ value: source.slice(index + 2, end), line, start: index, end, style: "line" });
        take(end - index);
        continue;
      }
      if (char === "/" && source[index + 1] === "*") {
        let end = index + 2;
        while (end < source.length && !(source[end] === "*" && source[end + 1] === "/")) end += 1;
        found.push({ value: source.slice(index + 2, end), line, start: index, end: Math.min(end + 2, source.length), style: "block" });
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
            while (cursor < source.length && /[a-z]/i.test(source[cursor])) cursor += 1;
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
      while (end < source.length && !(source[end] === "*" && source[end + 1] === "/")) end += 1;
      found.push({ value: source.slice(index + 2, end), line, start: index, end: Math.min(end + 2, source.length), style: "block" });
      for (let step = index; step < end; step += 1) if (source[step] === "\n") line += 1;
      index = Math.min(end + 2, source.length);
      continue;
    }
    if (source[index] === "\n") line += 1;
    index += 1;
  }
  return found;
}

function lineStartOf(source, index) {
  return source.lastIndexOf("\n", index - 1) + 1;
}

function lineEndOf(source, index) {
  const end = source.indexOf("\n", index);
  return end === -1 ? source.length : end;
}

function applyFix(source, comment) {
  const body = comment.value.trim();
  const anchor = /^#[-a-z0-9]+/.exec(body);
  const prefix = comment.style === "line" ? "// " : "/* ";
  const suffix = comment.style === "line" ? "" : " */";
  const replacement = anchor ? `${prefix}${anchor[0]}${suffix}` : "";
  const startLine = lineStartOf(source, comment.start);
  const endLine = lineEndOf(source, comment.end);
  const before = source.slice(startLine, comment.start);
  const after = source.slice(comment.end, endLine);
  if (before.trim() === "" && after.trim() === "") {
    const cutEnd = Math.min(endLine + 1, source.length);
    return { start: startLine, end: cutEnd, text: replacement === "" ? "" : `${replacement}\n` };
  }
  if (replacement === "") return { start: comment.start, end: comment.end, text: "" };
  return { start: comment.start, end: comment.end, text: replacement };
}

let failures = 0;
for (const file of files) {
  const absolute = path.join(root, file);
  let source = readFileSync(absolute, "utf8");
  const comments = STYLE_EXTENSIONS.has(path.extname(file)) ? styleComments(source) : codeComments(source);
  const offending = comments.filter((comment) => !ALLOWED.some((pattern) => pattern.test(comment.value.trim())));
  if (offending.length === 0) continue;
  failures += offending.length;
  if (!fix) {
    for (const comment of offending) {
      console.error(`  ${file}:${comment.line}: ${comment.value.trim().split("\n")[0].slice(0, 90)}`);
    }
    continue;
  }
  const edits = offending.map((comment) => applyFix(source, comment)).sort((left, right) => right.start - left.start);
  for (const edit of edits) source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
  source = `${source.replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "").replace(/\s+$/, "")}\n`;
  writeFileSync(absolute, source);
  console.log(`fixed ${file}: ${offending.length} comment(s)`);
}

if (!fix) {
  if (failures > 0) {
    console.error(`comments: ${failures} comment(s) where this repo allows none; run node scripts/check-comments.mjs --fix`);
    process.exit(1);
  }
  console.log(`comments: ${files.length} files, 0 comments`);
} else {
  console.log(`comments: ${failures} comment(s) fixed`);
}
