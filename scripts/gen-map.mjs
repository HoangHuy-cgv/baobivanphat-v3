import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { parseRoutes } from "./lib/routes.mjs";

const root = path.resolve(import.meta.dirname, "..");
const modulesRoot = path.join(root, "src", "modules");
const target = path.join(root, "docs", "MAP.md");

function walk(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

function physicalLines(file) {
  const source = readFileSync(file, "utf8");
  const count = source.split("\n").length;
  return source.endsWith("\n") ? count - 1 : count;
}

function publicNames(file) {
  const source = readFileSync(file, "utf8");
  const names = new Set();
  for (const block of source.matchAll(/export\s+(?:type\s+)?\{([\s\S]*?)\}/g)) {
    for (const part of block[1].split(",")) {
      const name = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).pop();
      if (name) names.add(name);
    }
  }
  for (const single of source.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|const|type)\s+([A-Za-z_$][\w$]*)/g)) {
    names.add(single[1]);
  }
  return [...names].sort();
}

const moduleNames = readdirSync(modulesRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const rows = [];
for (const name of moduleNames) {
  const directory = path.join(modulesRoot, name);
  const manifest = (await import(pathToFileURL(path.join(directory, "manifest.ts")).href)).manifest;
  const routesFile = path.join(directory, "routes.ts");
  const routes = existsSync(routesFile) ? parseRoutes(readFileSync(routesFile, "utf8")) : [];
  const publicFile = path.join(directory, "public.ts");
  const files = walk(directory)
    .map((file) => ({
      relative: path.relative(root, file).split(path.sep).join("/"),
      lines: physicalLines(file),
      test: /\.test\.tsx?$/.test(file),
    }))
    .sort((left, right) => left.relative.localeCompare(right.relative));
  const source = files.filter((file) => !file.test);
  rows.push({
    name,
    manifest,
    files,
    routes,
    sourceLines: source.reduce((total, file) => total + file.lines, 0),
    testLines: files.filter((file) => file.test).reduce((total, file) => total + file.lines, 0),
    api: existsSync(publicFile) ? publicNames(publicFile) : [],
  });
}

const lines = [];
lines.push("# Code map");
lines.push("");
lines.push("Generated from `src/modules`, each `manifest.ts`, and each `routes.ts` by `node scripts/gen-map.mjs`.");
lines.push("Run `pnpm map` after a change; `pnpm check` fails when this file is stale.");
lines.push("");
lines.push("## Modules");
lines.push("");
lines.push("| Module | Files | Source lines | Test lines | Depends | Tables | Doc |");
lines.push("| :--- | ---: | ---: | ---: | :--- | :--- | :--- |");
for (const row of rows) {
  const manifest = row.manifest;
  lines.push(
    `| \`${row.name}\` | ${row.files.length} | ${row.sourceLines} | ${row.testLines} | ${manifest.depends.join(", ") || "none"} | ${manifest.ownedTables.join(", ")} | \`${manifest.docPath}\` |`,
  );
}
lines.push("");
lines.push("## Surfaces");
for (const row of rows) {
  lines.push("");
  lines.push(`### ${row.name}`);
  lines.push("");
  lines.push(`Public API: ${row.api.map((name) => `\`${name}\``).join(", ")}`);
  lines.push("");
  lines.push("Routes:");
  if (row.routes.length === 0) lines.push("- none");
  for (const route of row.routes) lines.push(`- \`${route.method} ${route.path}\``);
}
lines.push("");
lines.push("## Files");
for (const row of rows) {
  lines.push("");
  lines.push(`### ${row.name}`);
  lines.push("");
  for (const file of row.files) {
    lines.push(`- \`${file.relative}\` ${file.lines}${file.test ? " (test)" : ""}`);
  }
}
lines.push("");

const generated = lines.join("\n");
const fileCount = rows.reduce((total, row) => total + row.files.length, 0);
const routeCount = rows.reduce((total, row) => total + row.routes.length, 0);

if (process.argv.includes("--check")) {
  let current = "";
  try {
    current = readFileSync(target, "utf8");
  } catch {
    current = "";
  }
  if (current !== generated) {
    console.error("docs/MAP.md is stale. Run `pnpm map` and commit the result.");
    process.exit(1);
  }
  console.log(`code map ok: ${rows.length} modules, ${fileCount} files, ${routeCount} routes`);
} else {
  writeFileSync(target, generated, "utf8");
  console.log(`wrote docs/MAP.md: ${rows.length} modules, ${fileCount} files, ${routeCount} routes`);
}
