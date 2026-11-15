import { readFileSync } from "node:fs";

export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_[\]()]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/ /g, "-");
}

export function headingsOf(file) {
  const text = readFileSync(file, "utf8");
  return text
    .split(/\r?\n/)
    .filter((line) => /^#{1,6}\s/.test(line))
    .map((line) => slug(line.replace(/^#{1,6}\s+/, "")));
}

const headingCache = new Map();
function anchorsOf(file) {
  if (!headingCache.has(file)) headingCache.set(file, new Set(headingsOf(file)));
  return headingCache.get(file);
}

export function anchorExists(file, anchor) {
  const need = decodeURIComponent(String(anchor).replace(/^#/, "")).toLowerCase();
  return anchorsOf(file).has(need);
}

const CODE_KEY = /^`([a-z][a-z0-9_]*)\/([a-z][a-z0-9_]*)`$/;

export function parseCodeCell(cell) {
  const match = String(cell ?? "").trim().match(CODE_KEY);
  if (!match) return null;
  return { namespace: match[1], code: match[2] };
}

function splitRow(line) {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  if (text.endsWith("|")) text = text.slice(0, -1);
  const cells = [];
  let current = "";
  let inCode = false;
  for (const char of text) {
    if (char === "`") inCode = !inCode;
    if (char === "|" && !inCode) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

export function readTables(file) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const tables = [];
  let heading = "";
  let headingLine = 0;
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    const match = line.match(/^(#{1,6})\s+(.*)$/);
    if (match) {
      heading = match[2];
      headingLine = index + 1;
    }
    if (/^\s*\|/.test(line) && index + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[index + 1])) {
      const header = splitRow(line);
      const rows = [];
      let next = index + 2;
      while (next < lines.length && /^\s*\|/.test(lines[next])) {
        rows.push({ cells: splitRow(lines[next]), line: next + 1 });
        next += 1;
      }
      tables.push({ heading, headingLine, header, headerLine: index + 1, rows });
      index = next;
      continue;
    }
    index += 1;
  }
  return tables;
}

function isLabelCell(cell) {
  return /^Label$|Vietnamese UI Label/.test(String(cell ?? "").trim());
}

function isCodeCell(cell) {
  return /^Code$/i.test(String(cell ?? "").trim());
}

export function labelTableColumns(table) {
  const codeIndex = table.header.findIndex(isCodeCell);
  const labelIndex = table.header.findIndex(isLabelCell);
  if (codeIndex < 0 || labelIndex < 0) return null;
  return { codeIndex, labelIndex };
}

export function isLabelTable(table, indexNamespaces) {
  const strict = labelTableColumns(table);
  if (strict) return strict;
  const labelIndex = table.header.findIndex(isLabelCell);
  if (labelIndex < 0) return null;
  const known = new Set(indexNamespaces);
  const qualifies = table.rows.some((row) => {
    const parsed = parseCodeCell(row.cells[0]);
    return parsed !== null && known.has(parsed.namespace);
  });
  if (!qualifies) return null;
  return { codeIndex: 0, labelIndex };
}

export function readNamespaceIndex(glossaryPath) {
  const namespaces = [];
  const seen = new Set();
  for (const table of readTables(glossaryPath)) {
    if (slug(table.heading) !== "01-namespaces") continue;
    if (table.header.length === 0 || table.header[0].trim().toLowerCase() !== "namespace") continue;
    for (const row of table.rows) {
      for (const match of (row.cells[0] ?? "").matchAll(/`([a-z][a-z0-9_]*)`/g)) {
        if (!seen.has(match[1])) {
          seen.add(match[1]);
          namespaces.push(match[1]);
        }
      }
    }
  }
  return namespaces;
}

export function readNamespaceStatus(glossaryPath) {
  const status = new Map();
  for (const table of readTables(glossaryPath)) {
    if (slug(table.heading) !== "01-namespaces") continue;
    if (table.header.length === 0 || table.header[0].trim().toLowerCase() !== "namespace") continue;
    const statusIndex = table.header.findIndex((cell) => cell.trim().toLowerCase() === "status");
    if (statusIndex < 0) continue;
    for (const row of table.rows) {
      const value = (row.cells[statusIndex] ?? "").trim().toLowerCase();
      for (const match of (row.cells[0] ?? "").matchAll(/`([a-z][a-z0-9_]*)`/g)) {
        status.set(match[1], value);
      }
    }
  }
  return status;
}

export function readLabelRows(glossaryPath) {
  const index = new Set(readNamespaceIndex(glossaryPath));
  const rows = [];
  for (const table of readTables(glossaryPath)) {
    const found = isLabelTable(table, index);
    if (!found) continue;
    for (const row of table.rows) {
      const parsed = parseCodeCell(row.cells[found.codeIndex]);
      if (!parsed) continue;
      const text = (row.cells[found.labelIndex] ?? "").trim();
      if (text === "" || text === "—") continue;
      rows.push({
        namespace: parsed.namespace,
        code: parsed.code,
        text,
        line: row.line,
        section: table.heading === "" ? "" : slug(table.heading),
      });
    }
  }
  return rows;
}

export function readBanned(glossaryPath) {
  const entries = [];
  for (const table of readTables(glossaryPath)) {
    if (table.header.length === 0 || table.header[0].trim().toLowerCase() !== "banned") continue;
    for (const row of table.rows) {
      const first = row.cells[0] ?? "";
      const instead = (row.cells[1] ?? "").trim();
      const parts = first.matchAll(/`([^`]*)`|([^`]+)/g);
      for (const part of parts) {
        if (part[1] === undefined) {
          if (/[^\s`,;]+/.test(part[2])) break;
          continue;
        }
        const word = part[1].trim();
        if (word !== "") entries.push({ word, instead, line: row.line });
      }
    }
  }
  return entries;
}

export function readCollisions(tsvPath) {
  const lines = readFileSync(tsvPath, "utf8").split(/\r?\n/);
  const rows = [];
  lines.forEach((line, index) => {
    if (line.trim() === "" || line.startsWith("#")) return;
    const [text = "", keys = "", anchor = "", reason = ""] = line.split("\t");
    rows.push({
      text: text.trim(),
      keys: keys
        .split(",")
        .map((key) => key.trim())
        .filter((key) => key !== ""),
      anchor: anchor.trim(),
      reason: reason.trim(),
      line: index + 1,
    });
  });
  return rows;
}
