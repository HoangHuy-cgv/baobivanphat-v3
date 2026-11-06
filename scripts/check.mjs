import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const toolRoots = ["C:\\Workspace\\tools"];

function resolveTool(name) {
  const extensions = process.platform === "win32" ? [".exe", ".cmd", ""] : [""];
  for (const directory of (process.env.PATH ?? "").split(path.delimiter)) {
    for (const extension of extensions) {
      const candidate = path.join(directory, `${name}${extension}`);
      if (directory && existsSync(candidate)) return candidate;
    }
  }
  for (const toolRoot of toolRoots) {
    for (const extension of extensions) {
      const candidate = path.join(toolRoot, name, `${name}${extension}`);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const tempDirectory = mkdtempSync(path.join(os.tmpdir(), "v3-check-"));
const duplicateFile = path.join(tempDirectory, "decisions-dupes.tsv");

const steps = [];
function addStep(name, command, options = {}) {
  steps.push({ name, command, ...options });
}

const vale = resolveTool("vale");
const lychee = resolveTool("lychee");
const qsv = resolveTool("qsv");

addStep("binding types", "pnpm exec cf workers types");
addStep("typecheck", "pnpm exec tsc --noEmit");
addStep("lint", "pnpm lint");
addStep("import boundary", "node scripts/check-boundaries.mjs");
addStep("ui kit", "node scripts/check-ui-kit.mjs");
addStep("line budget", "node scripts/check-lines.mjs");
addStep("route parity and code map", "node scripts/check-routes.mjs && node scripts/gen-map.mjs --check");
addStep("permission matrix", "node scripts/check-matrix.mjs");
addStep("glossary coverage", "node scripts/check-glossary.mjs");
addStep("allowlist format", "node scripts/check-allowlists.mjs");
addStep("unit tests", "pnpm exec vitest run");
addStep("code sequences", "node scripts/check-platform.mjs codes");
addStep("change log", "node scripts/check-platform.mjs change-log");
addStep("vale", vale ? `"${vale}" --glob="*.md" .` : null);
addStep("lychee", lychee ? `"${lychee}" .` : null);
addStep("decisions schema", qsv ? `"${qsv}" validate docs/decisions.tsv docs/decisions.schema.json` : null);
addStep("duplicate decisions", qsv ? `"${qsv}" dedup -s decision -D "${duplicateFile}" docs/decisions.tsv` : null, {
  quiet: true,
});
addStep("duplicate count", qsv ? `"${qsv}" count "${duplicateFile}"` : null, { expectStdout: "0" });

const results = [];
const transcript = [];
for (const step of steps) {
  if (!step.command) {
    results.push({ name: step.name, status: "missing tool", code: 1 });
    console.error(`\n== ${step.name}: missing tool on PATH and in C:\\Workspace\\tools`);
    continue;
  }
  console.log(`\n== ${step.name}\n$ ${step.command}`);
  const run = spawnSync(step.command, {
    cwd: root,
    shell: true,
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0" },
  });
  const stdout = run.stdout ?? "";
  const stderr = run.stderr ?? "";
  transcript.push(`\n===== ${step.name} (exit ${run.status ?? 1}) =====\n${stdout}${stderr}`);
  if (step.quiet) {
    console.log(`(${stdout.trim().split("\n").length} lines of output, shown by the next step when non-empty)`);
  } else {
    process.stdout.write(stdout);
  }
  process.stderr.write(stderr);
  let code = run.status ?? 1;
  let note = "";
  if (step.expectStdout !== undefined) {
    const actual = stdout.trim();
    if (actual !== step.expectStdout) {
      note = `expected "${step.expectStdout}", got "${actual}"`;
      code = 1;
    }
  }
  console.log(`exit ${code}${note ? ` (${note})` : ""}`);
  results.push({ name: step.name, code, note });
}

const failures = results.filter((result) => result.code !== 0);
console.log("\n== summary");
for (const result of results) {
  console.log(`  ${result.code === 0 ? "pass" : "FAIL"}  ${result.name}${result.note ? `  ${result.note}` : ""}`);
}
console.log(`  ${results.length - failures.length}/${results.length} checks passed`);

if (failures.length > 0) {
  const logFile = path.join(tempDirectory, "v3-check.log");
  writeFileSync(logFile, transcript.join(""), "utf8");
  console.error(`\npnpm check failed: ${failures.map((result) => result.name).join(", ")}`);
  console.error(`full log: ${logFile}`);
  process.exit(1);
}
console.log("\npnpm check passed");
