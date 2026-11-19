import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const rootIndex = process.argv.indexOf("--root");
const root = rootIndex >= 0 && process.argv[rootIndex + 1] ? path.resolve(process.argv[rootIndex + 1]) : path.resolve(import.meta.dirname, "..");
const specsDir = path.join(root, "tests", "e2e");

function git(args) {
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if ((run.status ?? 1) !== 0) return null;
  return run.stdout.trim();
}

function baseCommit() {
  for (const ref of ["origin/main", "main"]) {
    const base = git(["merge-base", ref, "HEAD"]);
    if (base) return base;
  }
  return git(["rev-parse", "HEAD"]);
}

function collect(out, names) {
  for (const entry of (out ?? "").split("\n").map((line) => line.trim()).filter(Boolean)) names.add(entry);
}

function changedFiles(base) {
  const names = new Set();
  collect(git(["diff", "--name-only", `${base}...HEAD`]), names);
  collect(git(["diff", "--name-only", "HEAD"]), names);
  collect(git(["diff", "--cached", "--name-only"]), names);
  collect(git(["ls-files", "--others", "--exclude-standard"]), names);
  return [...names].sort();
}

function specsOnDisk() {
  return readdirSync(specsDir)
    .filter((name) => name.endsWith(".spec.ts"))
    .map((name) => `tests/e2e/${name}`)
    .sort();
}

function readSafe(file) {
  try {
    return readFileSync(path.join(root, file), "utf8");
  } catch {
    return "";
  }
}

function moduleOf(file) {
  const match = /^src\/modules\/([^/]+)\//.exec(file);
  return match ? match[1] : null;
}

function moduleKeywords(mod) {
  const keys = new Set();
  const routes = readSafe(`src/modules/${mod}/routes.ts`);
  for (const match of routes.matchAll(/path:\s*"(\/api\/[^"]+)"/g)) {
    const full = match[1];
    const parts = full.split("/").filter(Boolean);
    if (parts.length >= 2) keys.add(`/${parts[0]}/${parts[1]}`);
    keys.add(full.split("/:")[0]);
  }
  const entry = readSafe(`src/modules/${mod}/entry.tsx`);
  for (const match of entry.matchAll(/path:\s*"([^"]+)"/g)) {
    if (match[1]) keys.add(`/${match[1]}`);
  }
  keys.add(`modules/${mod}`);
  return [...keys];
}

const CORE_PREFIXES = [
  "scripts/run-e2e",
  "scripts/e2e-",
  "src/modules/platform/",
  "src/modules/access/",
  "src/labels/",
  "docs/business/glossary.md",
];

const SKIP_PREFIXES = ["docs/", "README.md", "AGENTS.md", "tests/unit/"];
const SMOKE_PREFIXES = [...SKIP_PREFIXES, ".github/workflows/", "scripts/check", "scripts/merge"];
const SMOKE_SPEC = "tests/e2e/first-sign-in.spec.ts";

const base = baseCommit();
const changed = changedFiles(base);
const specs = specsOnDisk();
const texts = new Map(specs.map((spec) => [spec, readSafe(spec)]));

const core = changed.filter((file) => CORE_PREFIXES.some((prefix) => file.startsWith(prefix)));
const direct = changed.filter((file) => file.startsWith("tests/e2e/") && file.endsWith(".spec.ts"));
const modules = [...new Set(changed.map(moduleOf).filter(Boolean))];
const scoped = new Set(direct.filter((spec) => specs.includes(spec)));

for (const mod of modules) {
  const keys = moduleKeywords(mod);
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

function scopePayload() {
  if (smokeOnly) return { version: 1, base, changed, specs: [SMOKE_SPEC], full: false };
  return { version: 1, base, changed, specs: full ? [] : ordered, full };
}

const scopeIndex = process.argv.indexOf("--scope-out");
if (scopeIndex >= 0) {
  const outArg = process.argv[scopeIndex + 1];
  if (!outArg) {
    console.error("e2e-changed: missing path after --scope-out");
    process.exit(2);
  }
  const outFile = path.resolve(root, outArg);
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(scopePayload(), null, 2)}\n`);
}

const display = smokeOnly ? [SMOKE_SPEC] : ordered;

if (process.argv.includes("--skip")) {
  console.log(smokeOnly && changed.every((file) => SKIP_PREFIXES.some((prefix) => file.startsWith(prefix))) ? "true" : "false");
  process.exit(0);
}

if (process.argv.includes("--specs-only")) {
  console.log(full ? "" : display.join(" "));
  process.exit(0);
}

if (full) {
  if (changed.length === 0) console.log("e2e-changed: no local changes against base; run pnpm test:e2e for the full suite");
  else if (core.length > 0) console.log(`e2e-changed: core change touches ${core[0]}; run the full suite`);
  else console.log("e2e-changed: no spec maps to the changed files; run the full suite");
  console.log("pnpm test:e2e");
  process.exit(0);
}

console.log(`e2e-changed: base ${base.slice(0, 12)}, ${changed.length} changed file(s), ${display.length} scoped spec(s)`);
console.log(`pnpm test:e2e ${display.join(" ")}`);
