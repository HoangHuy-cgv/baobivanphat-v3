import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { EVIDENCE_DIR } from "./evidence-path.mjs";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, EVIDENCE_DIR, "runtime-stylesheets-2026-11-15");
const runDir = path.join(root, EVIDENCE_DIR, "runtime-stylesheets");
const spec = "tests/e2e/stylesheets.spec.ts";
const target = "src/modules/sales/entry.tsx";
const importLine = 'import "./public.css";\n';
const deadLine = 'if (false) { void import("./public.css"); }\n';
const intended = [
  "docs/features/cross-cutting-flows.md",
  "docs/tech/gates.md",
  "scripts/evidence-runtime-stylesheets.mjs",
  "tests/e2e/stylesheets.spec.ts",
].sort();

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const records = [];

function capture(stem, command, env = {}) {
  const run = spawnSync(command, {
    cwd: root,
    shell: true,
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", ...env },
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

const modulesDir = path.join(root, "src", "modules");
const published = readdirSync(modulesDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .filter((name) => existsSync(path.join(modulesDir, name, "public.css")))
  .sort();
if (published.length === 0) throw new Error("no src/modules/*/public.css was found on disk");

const targetPath = path.join(root, target);
const original = readFileSync(targetPath, "utf8");
if (!original.includes(importLine)) throw new Error(`${target} does not contain ${importLine.trim()}, so the probe cannot remove it`);

function runSpec(stem, run) {
  rmSync(path.join(runDir, `${run}.json`), { force: true });
  rmSync(path.join(runDir, `${run}.png`), { force: true });
  const record = capture(stem, `pnpm test:e2e ${spec}`, { RUNTIME_STYLESHEETS_RUN: run });
  return { record, run };
}

function legEvidence(stem, run) {
  const artifact = capture(
    `${stem}-artifacts`,
    `ls -l ${path.posix.join(EVIDENCE_DIR, "runtime-stylesheets", `${run}.json`)} ${path.posix.join(EVIDENCE_DIR, "runtime-stylesheets", `${run}.png`)}`,
  );
  const evidence = capture(
    `${stem}-evidence`,
    `cat ${path.posix.join(EVIDENCE_DIR, "runtime-stylesheets", `${run}.json`)}`,
  );
  const jsonFile = path.join(runDir, `${run}.json`);
  const pngFile = path.join(runDir, `${run}.png`);
  if (!existsSync(jsonFile)) throw new Error(`${stem}: the spec wrote no ${path.relative(root, jsonFile)}`);
  if (!existsSync(pngFile) || statSync(pngFile).size === 0) {
    throw new Error(`${stem}: the spec wrote no ${path.relative(root, pngFile)}`);
  }
  return { artifact, evidence, json: JSON.parse(readFileSync(jsonFile, "utf8")), jsonFile, pngFile };
}

function expectLoaded(json, stem) {
  const loaded = json.stylesheets.filter((entry) => entry.loaded === true).map((entry) => entry.module);
  const missing = published.filter((module) => !loaded.includes(module));
  const unexpected = loaded.filter((module) => !published.includes(module));
  if (missing.length > 0 || unexpected.length > 0) {
    throw new Error(
      `${stem}: the spec reports ${loaded.join(", ") || "no module"} loaded, but disk publishes ${published.join(", ")}`,
    );
  }
}

function expectRed(stem, record) {
  const text = `${record.stdout}${record.stderr}`;
  if (record.status === 0) throw new Error(`${stem}: the spec stayed green with the sales stylesheet unloaded`);
  const line = "sales: the running app never loaded src/modules/sales/public.css";
  if (!text.includes(line)) throw new Error(`${stem}: the spec failed without naming "${line}"`);
  return line;
}

function restore(stem) {
  writeFileSync(targetPath, original);
  if (readFileSync(targetPath, "utf8") !== original) throw new Error(`${stem}: ${target} was not restored byte for byte`);
}

const sections = [];
const redLine = "sales: the running app never loaded src/modules/sales/public.css";

const baseline = runSpec("green-baseline", "green-baseline");
if (baseline.record.status !== 0) throw new Error("green-baseline: the spec is not green on the untouched tree");
const baselineEvidence = legEvidence("green-baseline", baseline.run);
expectLoaded(baselineEvidence.json, "green-baseline");
sections.push({
  title: `Green baseline: all ${published.length} published stylesheets load at ${baselineEvidence.json.url}`,
  records: [baseline.record, baselineEvidence.artifact, baselineEvidence.evidence],
});

writeFileSync(targetPath, original.replace(importLine, ""));
try {
  const diff = capture("red-removed-import-diff", `git diff -- ${target}`);
  if (!`${diff.stdout}`.includes(`-${importLine.trim()}`)) {
    throw new Error("red-removed-import: the diff does not show the removed stylesheet import");
  }
  const red = runSpec("red-removed-import", "red-removed-import");
  expectRed("red-removed-import", red.record);
  const evidence = legEvidence("red-removed-import", red.run);
  const sales = evidence.json.stylesheets.find((entry) => entry.module === "sales");
  if (sales?.loaded !== false || sales?.devId !== null) {
    throw new Error(`red-removed-import: the evidence still reports sales loaded=${sales?.loaded} devId=${sales?.devId}`);
  }
  sections.push({
    title: `Red with \`${importLine.trim()}\` removed from ${target}: the spec names sales`,
    records: [diff, red.record, evidence.artifact, evidence.evidence],
  });
} finally {
  restore("red-removed-import");
}

const restored = runSpec("green-restored", "green-restored");
if (restored.record.status !== 0) throw new Error("green-restored: the spec is not green after the byte-identical restore");
const restoredEvidence = legEvidence("green-restored", restored.run);
expectLoaded(restoredEvidence.json, "green-restored");
sections.push({
  title: `Green after the byte-identical restore of ${target}`,
  records: [restored.record, restoredEvidence.artifact, restoredEvidence.evidence],
});

writeFileSync(targetPath, original.replace(importLine, deadLine));
try {
  const diff = capture("red-dead-import-diff", `git diff -- ${target}`);
  if (!`${diff.stdout}`.includes(`+${deadLine.trim()}`)) {
    throw new Error("red-dead-import: the diff does not show the dead dynamic import");
  }
  const gate = capture("red-dead-import-architecture", "node scripts/check-architecture.mjs");
  if (gate.status !== 0) throw new Error("red-dead-import: the static gate already rejects the dead import, so this leg proves nothing");
  const red = runSpec("red-dead-import", "red-dead-import");
  expectRed("red-dead-import", red.record);
  const evidence = legEvidence("red-dead-import", red.run);
  const sales = evidence.json.stylesheets.find((entry) => entry.module === "sales");
  if (sales?.loaded !== false) throw new Error("red-dead-import: the evidence still reports sales loaded");
  sections.push({
    title: "Red with the sales import turned into dead code the static gate accepts",
    records: [diff, gate, red.record, evidence.artifact, evidence.evidence],
  });
} finally {
  restore("red-dead-import");
}

function tree(stem) {
  const status = capture(stem, "git status --porcelain -uall");
  if (status.status !== 0) throw new Error(`${stem}: git status failed`);
  const listed = status.stdout
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => line.slice(3).replace(/^"|"$/g, ""))
    .sort();
  const extra = listed.filter((file) => !intended.includes(file));
  const missing = intended.filter((file) => !listed.includes(file));
  if (extra.length > 0 || missing.length > 0) {
    throw new Error(`${stem}: the tree holds ${listed.join(", ")}; unexpected ${extra.join(", ") || "none"}, missing ${missing.join(", ") || "none"}`);
  }
  return status;
}

const treeAfterLegs = tree("tree-after-legs");
sections.push({ title: "Tree after the probes were restored", records: [treeAfterLegs] });

const check = capture("check", "pnpm check");
const tail = ["== tail of pnpm check", ...check.stdout.trimEnd().split("\n").slice(-22), "", `exit=${check.status}`, ""];
writeFileSync(path.join(outDir, "check-tail.txt"), tail.join("\n"));
if (check.status !== 0) throw new Error("pnpm check is not green");
sections.push({ title: "`pnpm check`, tail", records: [{ ...check, stdout: "", stderr: "", text: tail.join("\n") }] });

const treeAfterCheck = tree("tree-after-check");
sections.push({ title: "Tree after `pnpm check`", records: [treeAfterCheck] });

const report = [
  "# Runtime module stylesheets",
  "",
  "Generated by `scripts/evidence-runtime-stylesheets.mjs`. Every output below is captured from the command",
  "printed above it, with the process's own exit code; nothing in this file is written by hand.",
  "",
  `The rule under test: every published \`src/modules/<module>/public.css\` is loaded by the running app, not merely`,
  "imported in source. The spec enumerates those files from disk and reads the `<style data-vite-dev-id>` tags",
  "Vite injects, so a missing or dead import turns it red.",
  "",
  `Directory: \`.audit/evidence/runtime-stylesheets-2026-11-15/\`. Each run also leaves \`<stem>.stdout\`,`,
  "`<stem>.stderr`, and `<stem>.exit` beside this file. Each spec run leaves its own",
  "`.audit/evidence/runtime-stylesheets/<run>.json` and `<run>.png`.",
  "",
  "```",
  `expected red line: ${redLine}`,
  "```",
  "",
  ...sections.flatMap((section) => [
    `## ${section.title}`,
    "",
    "```",
    ...section.records.map((record) => {
      if (record === undefined) throw new Error(`${section.title}: a captured record is missing`);
      return (record.text ?? body(record)) + "\n";
    }),
    "```",
    "",
  ]),
].join("\n");

writeFileSync(path.join(outDir, "REPORT.md"), report);
console.log(`evidence: ${path.relative(root, outDir)}`);
