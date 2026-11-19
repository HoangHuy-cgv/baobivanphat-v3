// #api-docs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const modulesDir = path.join(root, "src", "modules");
const docsDir = path.join(root, "docs", "tech");
const failures = [];

function blockKeys(text, name) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^${name} = \\{$`).test(line));
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !/^\}/.test(lines[end])) end++;
  const body = lines.slice(start + 1, end).join("\n");
  return new Set(Array.from(body.matchAll(/([A-Za-z_][\w]*)\s*:/g), (match) => match[1]));
}

function documentedShapes() {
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

function topLevelKeys(objectText) {
  const keys = [];
  let depth = 0;
  let quote = null;
  for (let i = 0; i < objectText.length; i++) {
    const ch = objectText[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") { depth++; continue; }
    if (ch === "}") { depth--; continue; }
    if (depth !== 1) continue;
    const match = /^([A-Za-z_][\w]*)\s*:/.exec(objectText.slice(i));
    if (match && (i === 0 || /[\s,{]/.test(objectText[i - 1]))) {
      if (!["null", "true", "false", "undefined"].includes(match[1])) keys.push(match[1]);
      i += match[0].length - 1;
    }
  }
  return keys;
}

function viewFields(file) {
  const text = readFileSync(file, "utf8");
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
    views.push({ name, fields: topLevelKeys(body.slice(objectOpen, objectClose + 1)), line });
  }
  return views;
}

const shapes = documentedShapes();
const viewFiles = readdirSync(modulesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => path.join(modulesDir, entry.name, "service", "views.ts"))
  .filter((file) => existsSync(file));

for (const file of viewFiles) {
  for (const view of viewFields(file)) {
    const shape = shapes.get(view.name);
    if (!shape) continue;
    const missing = view.fields.filter((field) => !shape.keys.has(field));
    if (missing.length) {
      failures.push(`${path.relative(root, file)}:${view.line} ${view.name} returns ${missing.join(", ")}, which ${shape.file} does not document`);
    }
  }
}

if (failures.length) {
  for (const failure of failures) console.error(`  FAIL  ${failure}`);
  process.exit(1);
}
console.log(`api docs: ${shapes.size} documented shapes agree with their view functions`);
