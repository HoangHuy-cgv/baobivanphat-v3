import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  anchorExists,
  isLabelTable,
  labelTableColumns,
  parseCodeCell,
  readBanned,
  readCollisions,
  readLabelRows,
  readNamespaceIndex,
  readNamespaceStatus,
  readTables,
} from "./lib/markdown.mjs";
import { renderGlossary } from "./gen-labels.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const glossaryPath = path.join(root, "docs", "business", "glossary.md");
const collisionsPath = path.join(root, "docs", "business", "label-collisions.tsv");
const generatedPath = path.join(root, "src", "labels", "glossary.gen.ts");

const BLOCKING = new Set(["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10", "L11", "L12"]);

const problems = [];
const notes = [];

function problem(file, line, id, message) {
  problems.push({ file, line, id, message });
}

function note(file, line, id, message) {
  notes.push({ file, line, id, message });
}

function relative(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function sameSet(left, right) {
  return left.length === right.length && left.every((item) => right.includes(item));
}

function normalize(text) {
  return text
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/[.!?:,;]+$/u, "");
}

function blankComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ""))
    .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

const tables = readTables(glossaryPath);
const indexNamespaces = readNamespaceIndex(glossaryPath);
const index = new Set(indexNamespaces);
const rows = readLabelRows(glossaryPath);
const collisions = readCollisions(collisionsPath);
const banned = readBanned(glossaryPath);

const keyOf = (row) => `${row.namespace}/${row.code}`;
const keySet = new Set(rows.map(keyOf));
const textByKey = new Map(rows.map((row) => [keyOf(row), row.text]));

for (const table of tables) {
  const found = labelTableColumns(table);
  if (!found) continue;
  let yielded = 0;
  for (const row of table.rows) {
    if (!parseCodeCell(row.cells[found.codeIndex])) continue;
    const text = (row.cells[found.labelIndex] ?? "").trim();
    if (text === "" || text === "—") continue;
    yielded += 1;
  }
  if (yielded === 0) {
    problem(relative(glossaryPath), table.headerLine, "L0", `label table at line ${table.headerLine} yields no row; delete it or add a \`namespace/code\` row`);
  }
}

for (const table of tables) {
  const found = isLabelTable(table, index);
  if (!found) continue;
  for (const row of table.rows) {
    const cell = (row.cells[found.codeIndex] ?? "").trim();
    if (!parseCodeCell(cell)) {
      problem(relative(glossaryPath), row.line, "L1", `code cell ${JSON.stringify(cell)} is not \`namespace/code\`; rewrite it as \`namespace/code\``);
      continue;
    }
    const raw = row.cells[found.labelIndex] ?? "";
    const stripped = raw.replace(/^[ \t]/, "").replace(/[ \t]$/, "");
    const text = stripped.trim();
    if (text === "—") continue;
    if (text === "") {
      problem(relative(glossaryPath), row.line, "L4", `label cell for '${cell}' is empty; fill the label or use — for a textless concept`);
      continue;
    }
    if (stripped !== stripped.trim()) {
      problem(relative(glossaryPath), row.line, "L4", `label cell for '${cell}' has a leading or trailing space; keep exactly one markdown padding space`);
      continue;
    }
    if (/[{}]/.test(text)) {
      problem(relative(glossaryPath), row.line, "L4", `label cell for '${cell}' contains '{' or '}'; remove the interpolation, a label prints one fixed text`);
    }
  }
}

for (const row of rows) {
  if (!index.has(row.namespace)) {
    problem(relative(glossaryPath), row.line, "L2", `key '${keyOf(row)}' uses namespace '${row.namespace}' with no row in the §0.1 index table; add a row for \`${row.namespace}\` to the §0.1 index table`);
  }
}

const linesByKey = new Map();
for (const row of rows) {
  if (!linesByKey.has(keyOf(row))) linesByKey.set(keyOf(row), []);
  linesByKey.get(keyOf(row)).push(row.line);
}
for (const [key, lines] of linesByKey) {
  if (lines.length < 2) continue;
  for (const line of lines.slice(1)) {
    problem(relative(glossaryPath), line, "L3", `key '${key}' also appears on line ${lines[0]}; delete one of the rows`);
  }
}

const keysByText = new Map();
const lineByText = new Map();
for (const row of rows) {
  if (!keysByText.has(row.text)) {
    keysByText.set(row.text, []);
    lineByText.set(row.text, row.line);
  }
  keysByText.get(row.text).push(keyOf(row));
}
for (const [text, keys] of keysByText) {
  const unique = [...new Set(keys)];
  if (unique.length < 2) continue;
  const covering = collisions.filter((entry) => entry.text === text);
  if (covering.length === 0) {
    problem(relative(glossaryPath), lineByText.get(text), "L5", `text '${text}' is shared by keys ${unique.join(", ")} with no row in label-collisions.tsv; add a row naming the keys and the anchor, or spell the labels differently`);
    continue;
  }
  if (!covering.some((entry) => sameSet(entry.keys, unique))) {
    const named = covering.map((entry) => entry.keys.join(", ")).join("; ");
    problem(relative(glossaryPath), lineByText.get(text), "L5", `text '${text}' is shared by keys ${unique.join(", ")} but label-collisions.tsv names ${named}; update the keys set to match the glossary`);
  }
}

for (const entry of collisions) {
  for (const key of entry.keys) {
    if (!keySet.has(key)) {
      problem(relative(collisionsPath), entry.line, "L6", `collision row for text '${entry.text}' names unknown key '${key}'; delete it or add the glossary row`);
    }
  }
  if (!anchorExists(glossaryPath, entry.anchor)) {
    problem(relative(collisionsPath), entry.line, "L6", `collision row for text '${entry.text}' cites anchor '${entry.anchor}' that does not resolve; point it at the glossary section that already allows the share`);
  }
  const present = entry.keys.filter((key) => keySet.has(key));
  if (present.length === 0) continue;
  const texts = [...new Set(present.map((key) => textByKey.get(key)))];
  if (present.length < 2 || texts.length > 1) {
    problem(relative(collisionsPath), entry.line, "L7", `collision row for text '${entry.text}' is stale (keys read ${texts.map((text) => `'${text}'`).join(" vs ")}); delete the row or fix the glossary texts`);
  }
}

const rendered = renderGlossary(rows);
let current = null;
try {
  current = readFileSync(generatedPath, "utf8");
} catch {
  current = null;
}
if (current !== rendered) {
  problem(relative(generatedPath), 1, "L8", "generated registry differs from what scripts/gen-labels.mjs renders; run node scripts/gen-labels.mjs");
}

function escapePattern(word) {
  return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function boundaryPattern(word) {
  const start = /^[\p{L}\p{N}_]/u.test(word) ? "(?<![\\p{L}\\p{N}_])" : "";
  const end = /[\p{L}\p{N}_]$/u.test(word) ? "(?![\\p{L}\\p{N}_])" : "";
  return `${start}${escapePattern(word)}${end}`;
}

function isPlainWord(word) {
  return /^[\x00-\x7F]+$/.test(word) && !/[\s_]/.test(word);
}

const bannedByWord = new Map(banned.map((entry) => [entry.word, entry.instead]));
const substringWords = [...bannedByWord.keys()].filter((word) => !isPlainWord(word) || word === "doypack");
const substringRe = new RegExp(substringWords.map(boundaryPattern).join("|") || "(?!)", "gu");
const tokenWords = [...bannedByWord.keys()].filter((word) => isPlainWord(word) && word !== "priced" && word !== "doypack");
// A plain ASCII word only counts on its own: a whole string literal. English prose
// and identifiers reuse these spellings, so matching them there drowns the gate.
// `priced` is not matched at all: it is the live quotation_state/priced code, and a
// word scan cannot tell that use from a sales_order state (which the state union owns).

function reportBanned(file, clean, index, word) {
  problem(relative(file), lineOf(clean, index), "L10", `file uses banned word '${word}'; the glossary uses ${bannedByWord.get(word)} instead, so remove '${word}'`);
}

function scanTokens(file, clean) {
  for (const match of clean.matchAll(STRING_RE)) {
    const inner = match[0].slice(1, -1).trim();
    if (!tokenWords.includes(inner)) continue;
    reportBanned(file, clean, match.index ?? 0, inner);
  }
}

function walkFiles(directory, out) {
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry);
    if (statSync(full).isDirectory()) {
      walkFiles(full, out);
    } else if (/\.(ts|tsx|css)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function isGuarded(file) {
  const relativePath = relative(file);
  if (!relativePath.startsWith("src/") && !relativePath.startsWith("app/")) return false;
  if (relativePath.startsWith("src/labels/")) return false;
  if (relativePath.endsWith(".test.ts") || relativePath.endsWith(".test.tsx")) return false;
  if (relativePath.split("/").includes("tests")) return false;
  if (relativePath.split("/").pop() === "seed.ts") return false;
  return true;
}

// Text that is stored data rather than a rendered label: the seed and reset fixtures, and the
// Blowing machine settlement note, which the accountant reads as the voucher's own note.
const DATA_TEXT = new Set([
  "src/modules/cash/model/blowing-payout.ts",
  "src/modules/catalog/service/reset.ts",
]);

function isServiceModelOrApi(file) {
  const relativePath = relative(file);
  if (DATA_TEXT.has(relativePath)) return false;
  if (/^src\/modules\/[^/]+\/(service|model)\//.test(relativePath)) return true;
  return relativePath.startsWith("api/");
}

function lineOf(source, index) {
  return source.slice(0, index).split("\n").length;
}

function shortLiteral(text) {
  return text.length > 60 ? `${text.slice(0, 60)}…` : text;
}

const STRING_RE = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;

const registered = new Map();
for (const row of rows) {
  const folded = normalize(row.text);
  if (!registered.has(folded)) registered.set(folded, []);
  registered.get(folded).push(keyOf(row));
}

const unregistered = new Map();

for (const directory of [path.join(root, "src"), path.join(root, "app")]) {
  let files = [];
  try {
    files = walkFiles(directory, []);
  } catch {
    continue;
  }
  for (const file of files.sort()) {
    if (!isGuarded(file)) continue;
    const source = readFileSync(file, "utf8");
    const clean = blankComments(source);
    for (const match of clean.matchAll(substringRe)) {
      reportBanned(file, clean, match.index ?? 0, match[0]);
    }
    if (file.endsWith(".css")) continue;
    scanTokens(file, clean);
    for (const match of clean.matchAll(STRING_RE)) {
      const literal = match[0];
      const prefix = clean.slice(0, match.index).split("\n").pop() ?? "";
      if (/\bfrom\s*$/.test(prefix) || /\bimport\s*\(\s*$/.test(prefix)) continue;
      const inner = literal.slice(1, -1);
      if (!VIETNAMESE.test(inner)) continue;
      if (isServiceModelOrApi(file)) {
        note(relative(file), lineOf(clean, match.index ?? 0), "L11", `service, model, or API file holds Vietnamese literal '${shortLiteral(inner)}'; move the text to the glossary and read it through labelFor/labelMap`);
      }
      const folded = normalize(inner);
      const keys = registered.get(folded);
      if (keys) {
        const named = keys.map((key) => `'${key}'`).join(", ");
        const fix = keys.length === 1 ? `use labelFor("${keys[0].split("/")[0]}", "${keys[0].split("/")[1]}") instead of the literal` : `use labelFor with the key that fits this screen (one of ${named}) instead of the literal`;
        note(relative(file), lineOf(clean, match.index ?? 0), "L9", `literal '${shortLiteral(inner)}' duplicates registered text (${named}); ${fix}`);
        continue;
      }
      if (!unregistered.has(folded)) unregistered.set(folded, []);
      unregistered.get(folded).push({ file: relative(file), line: lineOf(clean, match.index ?? 0), shown: shortLiteral(inner) });
    }
    if (file.endsWith(".tsx")) {
      for (const match of clean.matchAll(/>([^<>{}]+)</g)) {
        const text = match[1].trim();
        if (text === "" || !VIETNAMESE.test(text)) continue;
        const keys = registered.get(normalize(text));
        if (!keys) continue;
        const named = keys.map((key) => `'${key}'`).join(", ");
        const fix = keys.length === 1 ? `use labelFor("${keys[0].split("/")[0]}", "${keys[0].split("/")[1]}") instead of the text` : `use labelFor with the key that fits this screen (one of ${named}) instead of the text`;
        note(relative(file), lineOf(clean, match.index ?? 0), "L9", `JSX text '${shortLiteral(text)}' duplicates registered text (${named}); ${fix}`);
      }
    }
  }
}

let recurring = 0;
for (const occurrences of unregistered.values()) {
  const files = new Set(occurrences.map((item) => item.file));
  if (files.size < 2) continue;
  recurring += 1;
  for (const item of occurrences) {
    note(item.file, item.line, "L9", `literal '${item.shown}' recurs in ${files.size} files with no glossary row; add a glossary row and read it through labelFor/labelMap`);
  }
}

const namespaceStatus = readNamespaceStatus(glossaryPath);
const callSites = new Map();
for (const file of walkFiles(path.join(root, "src"), [])) {
  const relativePath = relative(file);
  if (relativePath.startsWith("src/labels/")) continue;
  if (relativePath.endsWith(".test.ts") || relativePath.endsWith(".test.tsx")) continue;
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(/\b(?:labelFor|labelMap)\(\s*"([a-z][a-z0-9_]*)"/g)) {
    const name = match[1];
    if (!callSites.has(name)) callSites.set(name, []);
    callSites.get(name).push({ file: relativePath, line: lineOf(source, match.index ?? 0) });
  }
}

for (const namespace of indexNamespaces) {
  const status = namespaceStatus.get(namespace);
  const sites = callSites.get(namespace) ?? [];
  if (status === undefined) {
    problem(relative(glossaryPath), 1, "L12", `namespace '${namespace}' has no Status cell in the §0.1 index; write shipped or planned`);
    continue;
  }
  if (status === "shipped" && sites.length === 0) {
    problem(relative(glossaryPath), 1, "L12", `namespace '${namespace}' is marked shipped but no labelFor or labelMap call site reads it; render it or mark it planned`);
    continue;
  }
  if (status === "planned" && sites.length > 0) {
    const first = sites[0];
    problem(first.file, first.line, "L12", `namespace '${namespace}' is marked planned but this site already reads it; flip its Status cell to shipped`);
  }
}

problems.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));
notes.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : a.line - b.line));

for (const item of problems) {
  console.log(`${item.file}:${item.line} [${item.id} rule] ${item.message}`);
}
for (const item of notes) {
  console.log(`${item.file}:${item.line} [${item.id} note] ${item.message}`);
}

const namespaces = new Set(rows.map((row) => row.namespace));
console.log(`labels: ${rows.length} rows, ${namespaces.size} namespaces, ${collisions.length} shared texts, ${recurring} unregistered literals, ${problems.filter((item) => BLOCKING.has(item.id)).length} problems`);
process.exit(problems.some((item) => BLOCKING.has(item.id)) ? 1 : 0);
