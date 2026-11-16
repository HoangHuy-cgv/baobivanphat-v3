import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

const steps = [
  { name: "docs", command: "node scripts/check-docs.mjs" },
  { name: "decisions", command: "node scripts/check-decisions.mjs" },
  { name: "policy", command: "node scripts/check-policy.mjs" },
  { name: "architecture", command: "node scripts/check-architecture.mjs" },
  { name: "labels", command: "node scripts/check-labels.mjs" },
  { name: "feature map", command: "node scripts/check-feature-map.mjs" },
  { name: "features", command: "node scripts/check-features.mjs" },
  { name: "e2e scope", command: "node scripts/check-e2e-scope.mjs" },
  { name: "dev port", command: "node scripts/check-dev-port.mjs" },
  { name: "skill door", command: "node scripts/check-skill-door.mjs" },
  { name: "drizzle check", command: "pnpm exec drizzle-kit check" },
  { name: "binding types", command: "pnpm exec cf workers types" },
  { name: "typecheck", command: "pnpm exec tsc --noEmit" },
  { name: "lint", command: "pnpm lint" },
  { name: "build", command: "pnpm build" },
  { name: "unit tests", command: "pnpm exec vitest run" },
  { name: "evidence path", command: "node scripts/check-evidence-path.mjs" },
  { name: "e2e results", command: "node scripts/check-e2e-results.mjs" },
];

const results = [];
for (const step of steps) {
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
process.exit(failures.length === 0 ? 0 : 1);
