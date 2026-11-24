import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const glossaryPath = path.join(root, "docs", "business", "glossary.md");
const registryPath = path.join(root, "src", "labels", "labels.ts");
const NO_TEXT = new Set(["-", "\u2014", "\u2013", ""]);

export function parseGlossary(source) {
  const tree = new Map();
  for (const line of source.split(/\r?\n/)) {
    if (!line.startsWith("|")) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    const code = /^`([a-z_]+)\/([a-z0-9_]+)`$/.exec(cells[0] ?? "");
    if (!code) continue;
    const text = cells[1] ?? "";
    if (NO_TEXT.has(text)) continue;
    if (!tree.has(code[1])) tree.set(code[1], new Map());
    tree.get(code[1]).set(code[2], text);
  }
  return tree;
}

export function renderRegistry(tree) {
  const lines = [
    "export const LABELS = {",
  ];
  for (const namespace of [...tree.keys()].sort()) {
    lines.push(`  ${namespace}: {`);
    for (const key of [...tree.get(namespace).keys()].sort()) {
      lines.push(`    ${key}: ${JSON.stringify(tree.get(namespace).get(key))},`);
    }
    lines.push("  },");
  }
  lines.push("} as const;", "");
  return lines.join("\n");
}

const tree = parseGlossary(fs.readFileSync(glossaryPath, "utf8"));
const next = renderRegistry(tree);
const count = [...tree.values()].reduce((sum, labels) => sum + labels.size, 0);
const summary = `${tree.size} namespaces, ${count} labels`;

if (process.argv.includes("--check")) {
  const current = fs.existsSync(registryPath) ? fs.readFileSync(registryPath, "utf8").replace(/\r\n/g, "\n") : "";
  if (current !== next) {
    const held = current.split("\n");
    const wanted = next.split("\n");
    const index = Math.max(0, held.findIndex((line, i) => line !== wanted[i]));
    console.error(`labels: ${path.relative(root, registryPath)} does not match the glossary at line ${index + 1}`);
    console.error(`  glossary: ${JSON.stringify(wanted[index] ?? "")}`);
    console.error(`  file:     ${JSON.stringify(held[index] ?? "")}`);
    console.error("Run: pnpm labels");
    process.exit(1);
  }
  console.log(`labels: ${summary}`);
} else {
  fs.writeFileSync(registryPath, next, "utf8");
  console.log(`labels: wrote ${summary}`);
}
