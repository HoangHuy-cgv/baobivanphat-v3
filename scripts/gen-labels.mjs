import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readLabelRows } from "./lib/markdown.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const glossaryPath = path.join(root, "docs", "business", "glossary.md");
const outPath = path.join(root, "src", "labels", "glossary.gen.ts");

export function renderGlossary(rows) {
  const byNamespace = new Map();
  for (const row of rows) {
    if (!byNamespace.has(row.namespace)) byNamespace.set(row.namespace, new Map());
    byNamespace.get(row.namespace).set(row.code, row.text);
  }
  const lines = ["// @generated", "export const LABELS = {"];
  for (const namespace of [...byNamespace.keys()].sort()) {
    lines.push(`  ${namespace}: {`);
    const codes = byNamespace.get(namespace);
    for (const code of [...codes.keys()].sort()) {
      lines.push(`    ${code}: ${JSON.stringify(codes.get(code))},`);
    }
    lines.push("  },");
  }
  lines.push("} as const;", "");
  return lines.join("\n");
}

function main() {
  const rows = readLabelRows(glossaryPath);
  const linesByKey = new Map();
  for (const row of rows) {
    const key = `${row.namespace}/${row.code}`;
    if (!linesByKey.has(key)) linesByKey.set(key, []);
    linesByKey.get(key).push(row.line);
  }
  const dupes = [...linesByKey.entries()].filter(([, lines]) => lines.length > 1);
  if (dupes.length > 0) {
    for (const [key, lines] of dupes) {
      console.error(`refusing to write: key '${key}' appears on lines ${lines.join(" and ")}; delete one row`);
    }
    process.exit(1);
  }
  const namespaces = new Set(rows.map((row) => row.namespace));
  const rendered = renderGlossary(rows);
  if (process.argv.includes("--check")) {
    let current = null;
    try {
      current = readFileSync(outPath, "utf8");
    } catch {
      current = null;
    }
    if (current !== rendered) {
      console.error("glossary.gen.ts differs from what scripts/gen-labels.mjs renders; run node scripts/gen-labels.mjs");
      process.exit(1);
    }
    console.log(`glossary.gen.ts matches: ${rows.length} rows, ${namespaces.size} namespaces`);
    return;
  }
  mkdirSync(path.dirname(outPath), { recursive: true });
  writeFileSync(outPath, rendered);
  console.log(`wrote src/labels/glossary.gen.ts: ${rows.length} rows, ${namespaces.size} namespaces`);
}

const isMain = process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
