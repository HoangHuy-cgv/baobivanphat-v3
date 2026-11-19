// #api-docs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKIP_WORDS = new Set(["null", "true", "false", "undefined"]);

export function topLevelKeys(objectText) {
  const keys = [];
  const spreads = [];
  let depth = 0;
  let quote = null;
  let start = 1;
  for (let i = 1; i < objectText.length; i++) {
    const ch = objectText[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{" || ch === "[" || ch === "(") { depth++; continue; }
    if (ch === "}" || ch === "]" || ch === ")") {
      if (ch === "}" && depth === 0) { collect(objectText.slice(start, i), keys, spreads); return { keys, spreads }; }
      depth--;
      continue;
    }
    if (ch === "," && depth === 0) {
      collect(objectText.slice(start, i), keys, spreads);
      start = i + 1;
    }
  }
  collect(objectText.slice(start), keys, spreads);
  return { keys, spreads };
}

function collect(segment, keys, spreads) {
  const text = segment.trim();
  if (text === "") return;
  if (text.startsWith("...")) { spreads.push(text); return; }
  const match = /^([A-Za-z_$][\w$]*)\s*(?::|$)/.exec(text);
  if (match && !SKIP_WORDS.has(match[1])) keys.push(match[1]);
}

function blockKeys(text, name) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^${name} = \\{$`).test(line));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^\}/.test(lines[end])) end++;
  const body = lines.slice(start + 1, end).join("\n");
  return new Set(Array.from(body.matchAll(/([A-Za-z_][\w]*)\s*:/g), (match) => match[1]));
}

function documentedShapes(docsDir, root) {
  const shapes = new Map();
  for (const entry of readdirSync(docsDir, { withFileTypes: true })) {
    if (!entry.name.endsWith(".md")) continue;
    const file = path.join(docsDir, entry.name);
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/^([A-Z][A-Za-z0-9]+) = \{$/gm)) {
      const keys = blockKeys(text, match[1]);
      if (keys) shapes.set(match[1], { file: path.relative(root, file), keys });
    }
  }
  return shapes;
}

function matchingBrace(text, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function viewFields(text) {
  const views = [];
  for (const match of text.matchAll(/export function (\w+View)\s*\(/g)) {
    const bodyOpen = text.indexOf("{", text.indexOf(")", match.index));
    if (bodyOpen < 0) continue;
    const bodyClose = matchingBrace(text, bodyOpen);
    if (bodyClose < 0) continue;
    const body = text.slice(bodyOpen, bodyClose + 1);
    const returned = body.search(/return\s*\{/);
    if (returned < 0) continue;
    const objectOpen = body.indexOf("{", returned);
    const objectClose = matchingBrace(body, objectOpen);
    if (objectClose < 0) continue;
    const name = match[1].charAt(0).toUpperCase() + match[1].slice(1);
    const line = text.slice(0, match.index).split(/\r?\n/).length;
    const parsed = topLevelKeys(body.slice(objectOpen, objectClose + 1));
    views.push({ name, fields: parsed.keys, spreads: parsed.spreads, line });
  }
  return views;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const modulesDir = path.join(root, "src", "modules");
  const docsDir = path.join(root, "docs", "tech");
  const failures = [];
  const shapes = documentedShapes(docsDir, root);
  const viewFiles = readdirSync(modulesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(modulesDir, entry.name, "service", "views.ts"))
    .filter((file) => existsSync(file));

  for (const file of viewFiles) {
    for (const view of viewFields(readFileSync(file, "utf8"))) {
      const where = `${path.relative(root, file)}:${view.line}`;
      const shape = shapes.get(view.name);
      if (!shape) {
        failures.push(`${where} ${view.name} has no documented shape in docs/tech/*-api.md`);
        continue;
      }
      if (view.spreads.length > 0) {
        failures.push(`${where} ${view.name} returns ${view.spreads.join(", ")}, which hides its fields from this gate`);
      }
      const missing = view.fields.filter((field) => !shape.keys.has(field));
      if (missing.length) {
        failures.push(`${where} ${view.name} returns ${missing.join(", ")}, which ${shape.file} does not document`);
      }
    }
  }

  if (failures.length) {
    for (const failure of failures) console.error(`  FAIL  ${failure}`);
    process.exit(1);
  }
  console.log(`api docs: ${shapes.size} documented shapes agree with their view functions`);
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
