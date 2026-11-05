import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { parseMapRoutes, parseRoutes, routeKey } from "./lib/routes.mjs";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const modulesRoot = path.join(root, "src", "modules");
const mapFile = path.join(root, "docs", "MAP.md");
const manifestFields = new Set(["name", "depends", "ownedTables", "docPath"]);

const problems = [];
const fail = (message) => problems.push(message);
const relative = (file) => path.relative(root, file).split(path.sep).join("/");

const moduleNames = existsSync(modulesRoot)
  ? (await readdir(modulesRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  : [];

const declared = [];
for (const name of moduleNames) {
  const directory = path.join(modulesRoot, name);
  const manifestFile = path.join(directory, "manifest.ts");
  const routesFile = path.join(directory, "routes.ts");
  if (!existsSync(manifestFile)) {
    fail(`module directory "${name}" has no manifest.ts`);
    continue;
  }
  let manifest;
  try {
    manifest = (await import(pathToFileURL(manifestFile).href)).manifest;
  } catch (error) {
    fail(`${relative(manifestFile)} is not importable data: ${error.message}`);
    continue;
  }
  if (manifest?.name !== name) {
    fail(`${relative(manifestFile)} names the module "${manifest?.name}", the directory is "${name}"`);
  }
  for (const field of Object.keys(manifest ?? {})) {
    if (!manifestFields.has(field)) {
      fail(
        `${relative(manifestFile)} declares "${field}"; the manifest is data only. Routes live in routes.ts, roles live in docs/business/roles.md`,
      );
    }
  }
  if (!existsSync(routesFile)) {
    fail(`module directory "${name}" has no routes.ts`);
    continue;
  }
  for (const route of parseRoutes(await readFile(routesFile, "utf8"))) {
    declared.push({ ...route, module: name });
  }
}

const owner = new Map();
for (const route of declared) {
  const key = routeKey(route);
  if (owner.has(key)) fail(`${key} is declared by both ${owner.get(key)} and ${route.module}`);
  owner.set(key, route.module);
}

const listed = new Set(
  existsSync(mapFile) ? parseMapRoutes(await readFile(mapFile, "utf8")).map(routeKey) : [],
);
for (const key of owner.keys()) {
  if (!listed.has(key)) fail(`${key} is declared by ${owner.get(key)} but missing from docs/MAP.md; run pnpm map`);
}
for (const key of listed) {
  if (!owner.has(key)) fail(`docs/MAP.md lists ${key} that no module declares; run pnpm map`);
}

if (problems.length > 0) {
  console.error(`route parity: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`route parity ok: ${declared.length} routes, ${moduleNames.length} modules`);
