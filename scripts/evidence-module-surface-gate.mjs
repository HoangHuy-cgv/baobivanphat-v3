import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { EVIDENCE_DIR } from "./evidence-path.mjs";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, EVIDENCE_DIR, "module-surface-gate-2026-11-15");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const records = [];

function capture(stem, command) {
  const run = spawnSync(command, {
    cwd: root,
    shell: true,
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" },
  });
  const record = {
    stem,
    command,
    status: run.status ?? 1,
    stdout: run.stdout ?? "",
    stderr: run.stderr ?? "",
  };
  writeFileSync(path.join(outDir, `${stem}.stdout`), record.stdout);
  writeFileSync(path.join(outDir, `${stem}.stderr`), record.stderr);
  writeFileSync(path.join(outDir, `${stem}.exit`), `${record.status}\n`);
  records.push(record);
  console.log(`${stem}: exit=${record.status}`);
  return record;
}

function body(record) {
  const parts = [`$ ${record.command}`, ""];
  if (record.stdout !== "") parts.push(record.stdout.replace(/\n$/, ""));
  if (record.stderr !== "") parts.push(record.stderr.replace(/\n$/, ""));
  parts.push("", `exit=${record.status}`);
  return parts.join("\n");
}

const gate = `node ${path.relative(root, path.join(import.meta.dirname, "check-architecture.mjs"))}`;
const probes = [
  {
    leg: "stylesheets",
    file: "src/modules/catalog/views/catalog.css",
    plant: (original) => `${original}\n@use "../../access/views/screens";\n`,
    needle: 'imports "access/views/screens"',
  },
  {
    leg: "tokens",
    file: "src/modules/access/views/screens.css",
    plant: (original) => `${original}\n.probe-card {\n  --probe: 1px;\n}\n`,
    needle: 'declares design token "--probe"',
  },
  {
    leg: "tests",
    file: "tests/e2e/catalog-screen-access.spec.ts",
    plant: (original) => `${original}\nimport "../../src/modules/catalog/model/product.ts";\n`,
    needle: 'imports "catalog/model/product.ts"',
  },
  {
    leg: "stylesheet-entry",
    file: "src/modules/catalog/views/CatalogPage.tsx",
    plant: (original) => `${original}\nimport "./catalog.css";\n`,
    needle: 'imports stylesheet "./catalog.css"',
  },
  {
    leg: "stylesheet-loaded",
    file: "src/modules/catalog/entry.tsx",
    plant: (original) => original.replace('import "./public.css";\n', ""),
    needle: 'does not import "./public.css"',
  },
];

const sections = [];
for (const probe of probes) {
  const full = path.join(root, probe.file);
  const original = readFileSync(full, "utf8");
  const planted = probe.plant(original);
  if (planted === original) throw new Error(`${probe.leg}: the plant did not change ${probe.file}`);
  writeFileSync(full, planted);
  try {
    const diff = capture(`${probe.leg}-probe-diff`, `git diff -- ${probe.file}`);
    const red = capture(`${probe.leg}-red`, gate);
    if (red.status === 0 || !`${red.stdout}${red.stderr}`.includes(probe.needle)) {
      throw new Error(`${probe.leg}: the gate did not reject ${probe.file} with ${probe.needle}`);
    }
    sections.push({
      title: `${probe.leg}: red with a planted violation in ${probe.file}`,
      records: [diff, red],
    });
  } finally {
    writeFileSync(full, original);
  }
  if (readFileSync(full, "utf8") !== original) throw new Error(`${probe.leg}: ${probe.file} was not restored`);
  const green = capture(`${probe.leg}-green`, gate);
  if (green.status !== 0) throw new Error(`${probe.leg}: the gate is not green after the probe was removed`);
  sections.push({ title: `${probe.leg}: green after the probe was removed`, records: [green] });
}

const vitest = capture(
  "fixtures-vitest",
  "pnpm exec vitest run tests/unit/check-architecture-stale-edge.test.ts",
);
if (vitest.status !== 0) throw new Error("the fixture suite is not green");
sections.push({ title: "The fixture suite that holds the legs", records: [vitest] });

const policy = capture("policy", "node scripts/check-policy.mjs");
if (policy.status !== 0) throw new Error("check-policy is not green");
sections.push({ title: "Every citation still resolves", records: [policy] });

const check = capture("check", "pnpm check");
const tail = ["== tail of pnpm check", ...check.stdout.trimEnd().split("\n").slice(-22), "", `exit=${check.status}`, ""];
writeFileSync(path.join(outDir, "check-tail.txt"), tail.join("\n"));
if (check.status !== 0) throw new Error("pnpm check is not green");
sections.push({ title: "`pnpm check`, tail", records: [{ ...check, stdout: "", stderr: "", text: tail.join("\n") }] });

const five = capture(
  "five-specs",
  "pnpm test:e2e tests/e2e/catalog-screen-access.spec.ts tests/e2e/print-tool-master.spec.ts tests/e2e/product-bom.spec.ts tests/e2e/product-master.spec.ts tests/e2e/sign-in-lockout.spec.ts",
);
if (five.status !== 0) throw new Error("the five migrated specs are not green");
sections.push({ title: "The five migrated e2e specs", records: [five] });

const report = [
  "# Module surface gate",
  "",
  "Generated by `scripts/evidence-module-surface-gate.mjs`. Every output below is captured from the command",
  "printed above it, with the process's own exit code; nothing in this file is written by hand.",
  "",
  "Directory: `.audit/evidence/module-surface-gate-2026-11-15/`. Each run also leaves `<stem>.stdout`,",
  "`<stem>.stderr`, and `<stem>.exit` beside this file.",
  "",
  ...sections.flatMap((section) => [
    `## ${section.title}`,
    "",
    "```",
    ...section.records.map((record) => (record.text ?? body(record)) + "\n"),
    "```",
    "",
  ]),
].join("\n");

writeFileSync(path.join(outDir, "REPORT.md"), report);
console.log(`evidence: ${path.relative(root, outDir)}`);
