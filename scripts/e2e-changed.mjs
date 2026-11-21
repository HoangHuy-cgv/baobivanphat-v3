import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CORE_PREFIXES = [
  "scripts/run-e2e",
  "scripts/e2e-",
  "src/modules/platform/",
  "src/modules/access/",
  "src/labels/",
  "docs/business/glossary.md",
];

const SKIP_PREFIXES = ["docs/", "README.md", "AGENTS.md", "tests/unit/"];
export const SMOKE_PREFIXES = [...SKIP_PREFIXES, ".github/workflows/", "scripts/check", "scripts/merge"];
const SMOKE_SPEC = "tests/e2e/first-sign-in.spec.ts";

function readSafe(rootDir, file) {
  try {
    return readFileSync(path.join(rootDir, file), "utf8");
  } catch {
    return "";
  }
}

function specsOnDisk(rootDir) {
  try {
    return readdirSync(path.join(rootDir, "tests", "e2e"))
      .filter((name) => name.endsWith(".spec.ts"))
      .map((name) => `tests/e2e/${name}`)
      .sort();
  } catch {
    return [];
  }
}

function moduleOf(file) {
  const match = /^src\/modules\/([^/]+)\//.exec(file);
  return match ? match[1] : null;
}

// #manifest-dependents
function readManifestDependents(rootDir) {
  const modulesDir = path.join(rootDir, "src", "modules");
  const dependents = new Map();
  let entries;
  try {
    entries = readdirSync(modulesDir, { withFileTypes: true });
  } catch {
    return dependents;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const mod = entry.name;
    const source = readSafe(rootDir, `src/modules/${mod}/manifest.ts`);
    if (!source) continue;
    const match = /\bdepends\s*:\s*\[([^\]]*)\]/s.exec(source);
    if (!match) continue;
    for (const depMatch of match[1].matchAll(/["']([^"']+)["']/g)) {
      const dep = depMatch[1];
      if (!dependents.has(dep)) dependents.set(dep, new Set());
      dependents.get(dep).add(mod);
    }
  }
  return dependents;
}

function expandDependentModules(initialModules, dependents) {
  const expanded = new Set(initialModules);
  const queue = [...initialModules];
  while (queue.length > 0) {
    const mod = queue.shift();
    const next = dependents.get(mod);
    if (!next) continue;
    for (const dependent of next) {
      if (!expanded.has(dependent)) {
        expanded.add(dependent);
        queue.push(dependent);
      }
    }
  }
  return [...expanded].sort();
}

function moduleKeywords(rootDir, mod) {
  const keys = new Set();
  const routes = readSafe(rootDir, `src/modules/${mod}/routes.ts`);
  for (const match of routes.matchAll(/path:\s*"(\/api\/[^"]+)"/g)) {
    const full = match[1];
    const parts = full.split("/").filter(Boolean);
    if (parts.length >= 2) keys.add(`/${parts[0]}/${parts[1]}`);
    keys.add(full.split("/:")[0]);
  }
  const entry = readSafe(rootDir, `src/modules/${mod}/entry.tsx`);
  for (const match of entry.matchAll(/path:\s*"([^"]+)"/g)) {
    if (match[1]) keys.add(match[1].startsWith("/") ? match[1] : `/${match[1]}`);
  }
  keys.add(`modules/${mod}`);
  return [...keys];
}

export function resolveE2EScope(changedFiles, rootDir = process.cwd()) {
  const changed = [...new Set(changedFiles.map((file) => file.replaceAll("\\", "/")).filter(Boolean))].sort();
  const specs = specsOnDisk(rootDir);
  const texts = new Map(specs.map((spec) => [spec, readSafe(rootDir, spec)]));

  const core = changed.filter((file) => CORE_PREFIXES.some((prefix) => file.startsWith(prefix)));
  const direct = changed.filter((file) => file.startsWith("tests/e2e/") && file.endsWith(".spec.ts"));
  const initialModules = [...new Set(changed.map(moduleOf).filter(Boolean))];
  const modules = expandDependentModules(initialModules, readManifestDependents(rootDir));
  const scoped = new Set(direct.filter((spec) => specs.includes(spec)));

  for (const mod of modules) {
    const keys = moduleKeywords(rootDir, mod);
    for (const [spec, text] of texts) {
      if (keys.some((key) => text.includes(key))) scoped.add(spec);
    }
  }

  const ordered = [...scoped].sort();
  const smokeOnly =
    changed.length > 0 &&
    core.length === 0 &&
    ordered.length === 0 &&
    changed.every((file) => SMOKE_PREFIXES.some((prefix) => file.startsWith(prefix)));
  const full = !smokeOnly && (changed.length === 0 || core.length > 0 || ordered.length === 0);
  const skip = smokeOnly && changed.every((file) => SKIP_PREFIXES.some((prefix) => file.startsWith(prefix)));
  const resolvedSpecs = smokeOnly ? [SMOKE_SPEC] : full ? [] : ordered;

  return { specs: resolvedSpecs, full, smokeOnly, skip, core, modules };
}

function git(rootDir, args) {
  const run = spawnSync("git", args, { cwd: rootDir, encoding: "utf8" });
  if ((run.status ?? 1) !== 0) return null;
  return run.stdout.trim();
}

function baseCommit(rootDir) {
  for (const ref of ["origin/main", "main"]) {
    const base = git(rootDir, ["merge-base", ref, "HEAD"]);
    if (base) return base;
  }
  return git(rootDir, ["rev-parse", "HEAD"]);
}

function collect(out, names) {
  for (const entry of (out ?? "").split("\n").map((line) => line.trim()).filter(Boolean)) names.add(entry);
}

function changedFilesFromGit(rootDir, base) {
  const names = new Set();
  collect(git(rootDir, ["diff", "--name-only", `${base}...HEAD`]), names);
  collect(git(rootDir, ["diff", "--name-only", "HEAD"]), names);
  collect(git(rootDir, ["diff", "--cached", "--name-only"]), names);
  collect(git(rootDir, ["ls-files", "--others", "--exclude-standard"]), names);
  return [...names].sort();
}

function runCli() {
  const rootIndex = process.argv.indexOf("--root");
  const root =
    rootIndex >= 0 && process.argv[rootIndex + 1]
      ? path.resolve(process.argv[rootIndex + 1])
      : path.resolve(import.meta.dirname, "..");

  const base = baseCommit(root);
  const changed = changedFilesFromGit(root, base);
  const scope = resolveE2EScope(changed, root);

  const scopeIndex = process.argv.indexOf("--scope-out");
  if (scopeIndex >= 0) {
    const outArg = process.argv[scopeIndex + 1];
    if (!outArg) {
      console.error("e2e-changed: missing path after --scope-out");
      process.exit(2);
    }
    const outFile = path.resolve(root, outArg);
    mkdirSync(path.dirname(outFile), { recursive: true });
    writeFileSync(
      outFile,
      `${JSON.stringify({ version: 1, base, changed, specs: scope.specs, full: scope.full }, null, 2)}\n`,
    );
  }

  if (process.argv.includes("--skip")) {
    console.log(scope.skip ? "true" : "false");
    process.exit(0);
  }

  if (process.argv.includes("--specs-only")) {
    console.log(scope.full ? "" : scope.specs.join(" "));
    process.exit(0);
  }

  if (scope.full) {
    if (changed.length === 0) console.log("e2e-changed: no local changes against base; run pnpm test:e2e for the full suite");
    else if (scope.core.length > 0) console.log(`e2e-changed: core change touches ${scope.core[0]}; run the full suite`);
    else console.log("e2e-changed: no spec maps to the changed files; run the full suite");
    console.log("pnpm test:e2e");
    process.exit(0);
  }

  console.log(`e2e-changed: base ${base.slice(0, 12)}, ${changed.length} changed file(s), ${scope.specs.length} scoped spec(s)`);
  console.log(`pnpm test:e2e ${scope.specs.join(" ")}`);
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
