import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

const flags = new Set(["--docs-only", "--fast"]);
for (const arg of process.argv.slice(2)) {
  if (!flags.has(arg)) {
    console.error(`unknown flag: ${arg}\nusage: node scripts/check.mjs [--docs-only|--fast]`);
    process.exit(2);
  }
}
if (process.argv.includes("--docs-only") && process.argv.includes("--fast")) {
  console.error("--docs-only and --fast are different subsets; pass one");
  process.exit(2);
}
// A docs-only change cannot break the compiler, the linter, the build or vitest,
// so it runs the three checks that read files and prose.
const docsOnly = process.argv.includes("--docs-only");
// A fast pass on a small VPS skips the unit suite, which CI always runs.
const fast = process.argv.includes("--fast");

const steps = [
  { name: "comments", command: "node scripts/check-comments.mjs" },
  { name: "architecture", command: "node scripts/check-architecture.mjs" },
  { name: "labels", command: "node scripts/gen-labels.mjs --check", docsOnly: true },
  { name: "refusal codes", command: "node scripts/check-refusals.mjs", docsOnly: true },
  { name: "features", command: "node scripts/check-features.mjs", docsOnly: true },
  { name: "binding types", command: "pnpm exec cf workers types" },
  { name: "typecheck", command: "pnpm exec tsc --noEmit" },
  { name: "lint", command: "pnpm lint" },
  { name: "build", command: "pnpm build" },
  { name: "unit tests", command: "pnpm exec vitest run", heavy: true },
];

const selected = docsOnly
  ? steps.filter((step) => step.docsOnly === true)
  : fast
    ? steps.filter((step) => step.heavy !== true)
    : steps;

const results = [];
for (const step of selected) {
  console.log(`\n== ${step.name}\n$ ${step.command}`);
  const startedAt = performance.now();
  const run = spawnSync(step.command, {
    cwd: root,
    shell: true,
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0" },
  });
  const ms = Math.round(performance.now() - startedAt);
  process.stdout.write(run.stdout ?? "");
  process.stderr.write(run.stderr ?? "");
  const code = run.status ?? 1;
  console.log(`exit ${code}`);
  results.push({ name: step.name, code, ms });
}

const failures = results.filter((result) => result.code !== 0);
const totalMs = results.reduce((sum, result) => sum + result.ms, 0);
console.log("\n== summary");
for (const result of results) {
  console.log(`  ${result.code === 0 ? "pass" : "FAIL"}  ${result.name}  ${result.ms} ms`);
}
console.log(`  ${failures.length === 0 ? "pass" : "FAIL"}  TOTAL  ${totalMs} ms`);
if (failures.length === 0) {
  try {
    const dirty = execFileSync("git", ["status", "--porcelain", "--untracked-files=no"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (!dirty) {
      const head = execFileSync("git", ["rev-parse", "HEAD"], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      const gitDir = execFileSync("git", ["rev-parse", "--git-dir"], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
      const mode = docsOnly ? "docs-only" : fast ? "fast" : "full";
      writeFileSync(path.resolve(root, gitDir, "check-pass-sha"), `${head}\n${mode}\n`);
    }
  } catch {
    // Non-git temp dir or read-only gitdir; skip stamp.
  }
}
process.exit(failures.length === 0 ? 0 : 1);
