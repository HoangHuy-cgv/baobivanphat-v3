import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const pinMode = args.includes("--pin");
const rootArg = args.find((arg) => !arg.startsWith("--"));
const root = path.resolve(rootArg ?? path.resolve(import.meta.dirname, ".."));

const decisionLog = path.join(root, "docs/decisions.tsv");
const legacyLog = path.join(root, "docs/tech/claims-legacy.txt");
const pinLog = path.join(root, "docs/tech/lauren-tan-claims.tsv");
const sourceDoc = process.env.LAUREN_TAN_DOC
  ? path.resolve(process.env.LAUREN_TAN_DOC)
  : path.resolve(root, "../../../docs/research/lauren-tan/lauren-tan-operating-model.en.md");

const PIN_STALE = "pin stale, run node scripts/check-decisions.mjs --pin";
const COVERAGE = "NOT_COVERED";
const HEADER = ["decision", "date", "evidence", "result", "refs", "author", "claims"].join("\t");
const PIN_HEADER = ["id", "kind", "claim", "locator"].join("\t");

const failures = [];
const fail = (message) => failures.push(message);

function readIfPresent(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function serialized(rows) {
  const body = rows.map((row) => [row.id, row.kind, row.claim, row.locator].join("\t")).join("\n");
  return rows.length > 0 ? `${body}\n` : "";
}

function digest(rows) {
  return createHash("sha256").update(serialized(rows)).digest("hex");
}

function emptyPin() {
  return { rows: [], byId: new Map(), hash: "" };
}

function parsePin(text) {
  if (text === null) {
    fail(`pin missing at ${pinLog}`);
    return emptyPin();
  }

  const lines = text.split(/\r?\n/);
  const comments = lines.filter((line) => line.startsWith("#"));
  const sourceLine = comments.find((line) => /^#\s*source:\s*\S/.test(line));
  const hashLine = comments.find((line) => /^#\s*sha256:\s*[0-9a-f]{64}\s*$/.test(line));
  if (!sourceLine || !hashLine) {
    fail(`pin malformed at ${pinLog}: needs "# source:" and "# sha256:" comment lines`);
    return emptyPin();
  }

  const data = lines.filter((line) => line.trim() !== "" && !line.startsWith("#"));
  if (data[0] !== PIN_HEADER) {
    fail(`pin malformed at ${pinLog}: header must be ${PIN_HEADER.replaceAll("\t", " | ")}`);
    return emptyPin();
  }

  const rows = [];
  const byId = new Map();
  for (const [index, line] of data.slice(1).entries()) {
    const cells = line.split("\t");
    const where = `${pinLog}:${index + 2}`;
    if (cells.length !== 4) {
      fail(`pin malformed at ${where}: needs 4 fields`);
      continue;
    }
    const [id, kind, claim, locator] = cells.map((cell) => cell.trim());
    const expected = /^C\d+$/.test(id) ? "claim" : /^D\d+$/.test(id) ? "derived" : null;
    if (expected === null || kind !== expected) {
      fail(`pin malformed at ${where}: ${id} has kind ${kind}`);
      continue;
    }
    if (claim === "" || locator === "") {
      fail(`pin malformed at ${where}: empty claim or locator`);
      continue;
    }
    if (byId.has(id)) {
      fail(`pin malformed at ${where}: ${id} repeats`);
      continue;
    }
    rows.push({ id, kind, claim, locator });
    byId.set(id, { id, kind });
  }

  if (rows.length === 0) {
    fail(`pin malformed at ${pinLog}: no claim rows`);
    return emptyPin();
  }

  return { rows, byId, hash: hashLine.slice(hashLine.indexOf(":") + 1).trim() };
}

function parseSource(text) {
  const rows = [];
  const seen = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    const id = cells[0] ?? "";
    if (!/^[CD]\d+$/.test(id)) continue;
    const kind = id.startsWith("C") ? "claim" : "derived";
    const claim = cells[1] ?? "";
    const locator = (kind === "claim" ? (cells[3] ?? "") : (cells[2] ?? "")).replaceAll("`", "");
    if (claim === "" || locator === "") {
      fail(`source row ${id} lacks a claim or locator`);
      continue;
    }
    if (seen.has(id)) {
      fail(`source repeats ${id}`);
      continue;
    }
    seen.add(id);
    rows.push({ id, kind, claim, locator });
  }
  return rows;
}

function validateClaims(cell, where, byId) {
  if (cell === COVERAGE) return;

  const claimsOnly = /^(?:C\d+(?:, C\d+)*)(?: DERIVED(?: D\d+(?:, D\d+)*)?)?$/;
  const derivedOnly = /^DERIVED(?: D\d+(?:, D\d+)*)?$/;
  if (!claimsOnly.test(cell) && !derivedOnly.test(cell)) {
    const tokens = cell.split(/[,\s]+/).filter(Boolean);
    const firstD = tokens.find((token) => /^D\d+$/.test(token));
    const firstP = tokens.find((token) => /^P\d+$/.test(token));
    const firstOther = tokens.find(
      (token) => !/^C\d+$/.test(token) && !/^D\d+$/.test(token) && token !== "DERIVED",
    );
    const bad = (firstD && !tokens.includes("DERIVED") ? firstD : firstP ?? firstOther) ?? cell;
    fail(`${where} bad claim token "${bad}"`);
    return;
  }

  for (const [id] of cell.matchAll(/\b[CD]\d+\b/g)) {
    const expected = id.startsWith("C") ? "claim" : "derived";
    const pinned = byId.get(id);
    if (!pinned || pinned.kind !== expected) {
      fail(`${where} unknown claim ID "${id}"`);
    }
  }
}

const legacyText = readIfPresent(legacyLog);
const legacyIds = new Set();
if (legacyText === null) {
  fail(`legacy list missing at ${legacyLog}`);
} else {
  for (const line of legacyText.split(/\r?\n/)) {
    const id = line.trim();
    if (id === "" || id.startsWith("#")) continue;
    legacyIds.add(id);
  }
}

function counts(text) {
  const rows = text.split(/\r?\n/);
  let dataRows = 0;
  let legacyEmpty = 0;
  let filled = 0;
  for (let index = 1; index < rows.length; index += 1) {
    if (rows[index] === "") continue;
    dataRows += 1;
    const fields = rows[index].split("\t");
    const claims = (fields[6] ?? "").trim();
    if (claims === "") {
      if (legacyIds.has((fields[0] ?? "").trim())) legacyEmpty += 1;
    } else if (claims !== COVERAGE) {
      filled += 1;
    }
  }
  return { dataRows, legacyEmpty, filled };
}

const pin = pinMode ? emptyPin() : parsePin(readIfPresent(pinLog));

if (pinMode) {
  const sourceText = readIfPresent(sourceDoc);
  if (sourceText === null) {
    console.log(`claims: source absent at ${sourceDoc}`);
    process.exit(1);
  }
  const rows = parseSource(sourceText);
  if (failures.length > 0) {
    for (const message of failures) console.log(`claims: ${message}`);
    process.exit(1);
  }
  const relativeSource = path.relative(root, sourceDoc).split(path.sep).join("/");
  writeFileSync(pinLog, `# source: ${relativeSource}\n# sha256: ${digest(rows)}\n${PIN_HEADER}\n${serialized(rows)}`);
  const pinned = parsePin(readIfPresent(pinLog));
  const totals = counts(readIfPresent(decisionLog) ?? "");
  console.log(`claims: pin rewritten at ${pinLog}`);
  console.log(
    `claims: ${totals.dataRows} decisions, ${totals.legacyEmpty}/${legacyIds.size} legacy without a claim, ${totals.filled} with a claim, ${pinned.rows.length} IDs pinned`,
  );
  process.exit(0);
}

const sourceText = readIfPresent(sourceDoc);
if (sourceText === null) {
  console.log(
    `claims: source absent at ${sourceDoc}; verifying ${pin.rows.length} IDs against pinned ${pin.hash.slice(0, 12)}`,
  );
} else {
  const sourceRows = parseSource(sourceText);
  const sourceIds = sourceRows.map((row) => `${row.kind}:${row.id}`).sort();
  const pinIds = pin.rows.map((row) => `${row.kind}:${row.id}`).sort();
  const sameIds = sourceIds.length === pinIds.length && sourceIds.every((id, index) => id === pinIds[index]);
  if (!sameIds || digest(sourceRows) !== pin.hash) {
    fail(PIN_STALE);
  }
}

const decisionsText = readIfPresent(decisionLog);
if (decisionsText === null) {
  fail(`decision log missing at ${decisionLog}`);
}

const lines = (decisionsText ?? "").split(/\r?\n/);
if (lines[0] !== HEADER) {
  fail(`${decisionLog} header must be ${HEADER.replaceAll("\t", " | ")}`);
}

const logIds = new Set();
let dataRows = 0;
let legacyEmpty = 0;
let filled = 0;

for (let index = 1; index < lines.length; index += 1) {
  const line = lines[index];
  if (line === "") continue;
  dataRows += 1;
  const fields = line.split("\t");
  const decision = (fields[0] ?? "").trim();
  if (decision === "") {
    fail(`${decisionLog}:${index + 1} has no decision ID`);
    continue;
  }
  logIds.add(decision);
  const where = `${decisionLog}:${index + 1} ${decision}`;
  const claims = (fields[6] ?? "").trim();
  if (claims === "") {
    if (legacyIds.has(decision)) {
      legacyEmpty += 1;
    } else {
      fail(`${where} has an empty claims cell; every new decision cites a claim ID or NOT_COVERED`);
    }
    continue;
  }
  if (claims !== COVERAGE) filled += 1;
  validateClaims(claims, where, pin.byId);
}

for (const id of legacyIds) {
  if (!logIds.has(id)) {
    fail(`${legacyLog} names ${id}, which is no longer in ${decisionLog}`);
  }
}

for (const message of failures) console.log(`claims: ${message}`);
console.log(
  `claims: ${dataRows} decisions, ${legacyEmpty}/${legacyIds.size} legacy without a claim, ${filled} with a claim, ${pin.rows.length} IDs pinned`,
);
process.exit(failures.length === 0 ? 0 : 1);
