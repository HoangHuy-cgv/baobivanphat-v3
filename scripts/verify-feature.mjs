import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const evidenceRoot = path.join(root, ".audit", "evidence");
const featuresFile = path.join(root, "docs", "FEATURES.md");

function blocked(message) {
  console.error(`verify-feature: blocked: ${message}`);
  process.exit(2);
}

function stamp(date) {
  return date.toISOString().replace(/[:.]/g, "-");
}

function featureRows() {
  const lines = readFileSync(featuresFile, "utf8").split(/\r?\n/);
  const rows = [];
  let header = null;
  for (const [index, line] of lines.entries()) {
    if (!line.startsWith("|")) {
      header = null;
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    if (cells[0] === "ID" && cells[1] === "Feature") {
      header = cells;
      continue;
    }
    if (header === null || !/^[A-Z]\d+$/.test(cells[0] ?? "")) continue;
    const at = (name) => cells[header.indexOf(name)] ?? "";
    rows.push({
      id: cells[0],
      status: at("Status"),
      specs: at("Spec")
        .split(",")
        .map((spec) => spec.trim())
        .filter((spec) => spec !== "" && spec !== "-"),
      where: `docs/FEATURES.md:${index + 1}`,
    });
  }
  return rows;
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

function readRunRecord(startedAt) {
  const file = path.join(evidenceRoot, "e2e-run.json");
  if (!existsSync(file)) return null;
  if (statSync(file).mtimeMs + 2000 < startedAt) return null;
  return readJson(file);
}

function newestManifest(id, startedAt) {
  const dir = path.join(evidenceRoot, id);
  if (!existsSync(dir)) return null;
  const candidates = readdirSync(dir)
    .filter((name) => name.endsWith(".json") && !name.startsWith("verdict-"))
    .map((name) => path.join(dir, name))
    .filter((file) => statSync(file).mtimeMs + 2000 >= startedAt)
    .sort((left, right) => statSync(right).mtimeMs - statSync(left).mtimeMs);
  if (candidates.length === 0) return null;
  return readJson(candidates[0]);
}

function verifyOne(id) {
  const row = featureRows().find((entry) => entry.id === id);
  if (row === undefined) blocked(`unknown feature id "${id}"; it is not a row in docs/FEATURES.md`);
  if (row.status !== "shipped") {
    blocked(`${id} is ${row.status} in ${row.where}; no test asserts it, so there is no verdict to give`);
  }
  if (row.specs.length === 0) blocked(`${id} is shipped but names no spec in ${row.where}`);

  const startedAt = Date.now();
  const run = spawnSync(
    process.execPath,
    [path.join(root, "scripts", "run-e2e.mjs"), ...row.specs, "-g", `@${id}`],
    { cwd: root, stdio: "inherit" },
  );
  const code = run.status ?? 1;

  if (code !== 0) {
    const record = readRunRecord(startedAt);
    if (code === 2 || record?.phase === "blocked") {
      blocked(record?.error ?? `the e2e run refused to start (exit ${code})`);
    }
    console.error(
      `verify-feature: fail: ${id} failed in ${row.specs.join(", ")}; the failing assertion is the last Error block above`,
    );
    process.exit(1);
  }

  const manifest = newestManifest(id, startedAt);
  if (manifest === null) {
    blocked(
      `${id} passed but wrote no evidence under .audit/evidence/${id}; the evidence fixture is not writing, which a Playwright upgrade can cause`,
    );
  }

  const now = new Date();
  const verdict = {
    schema: 1,
    feature: id,
    status: row.status,
    specs: row.specs,
    test: manifest.title,
    testFile: manifest.file,
    evidenceDir: manifest.dir,
    pages: Array.isArray(manifest.pages) ? manifest.pages.length : 0,
    verdict: "pass",
    startedAt: new Date(startedAt).toISOString(),
    finishedAt: now.toISOString(),
  };
  const file = path.join(evidenceRoot, id, `verdict-${stamp(now)}.json`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(verdict, null, 2)}\n`);
  console.log(`feature ${id} pass: ${manifest.title}`);
  console.log(`  evidence ${manifest.dir}`);
  console.log(`  verdict ${file}`);
}

// #feature-verdicts
function fromResults(file) {
  const resultsPath = path.resolve(root, file);
  if (!existsSync(resultsPath)) blocked(`${file} does not exist; run pnpm test:e2e first`);
  const results = readJson(resultsPath);
  if (results === null || !Array.isArray(results.tests)) {
    blocked(`${file} has no tests array; it is not a schema 2 result file`);
  }
  if (!results.tests.some((test) => Array.isArray(test.tags) && test.tags.length > 0)) {
    blocked(`${file} records no tags; it predates the tagged suite, so rerun pnpm test:e2e`);
  }

  const scopeFile = path.join(path.dirname(resultsPath), "e2e-scope.json");
  const scope = existsSync(scopeFile) ? readJson(scopeFile) : null;
  const scoped = scope !== null && scope.full === false && Array.isArray(scope.specs);

  const outDir = path.join(evidenceRoot, "features");
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const failures = [];
  let evaluated = 0;
  let passed = 0;

  for (const row of featureRows().filter((entry) => entry.status === "shipped")) {
    if (scoped && !row.specs.some((spec) => scope.specs.includes(spec))) continue;
    evaluated += 1;
    const tests = results.tests.filter(
      (test) => Array.isArray(test.tags) && test.tags.includes(`@${row.id}`),
    );
    const verdict =
      tests.length === 0 ? "missing" : tests.every((test) => test.status === "passed") ? "pass" : "fail";
    if (verdict === "pass") passed += 1;
    const payload = {
      schema: 1,
      feature: row.id,
      status: row.status,
      specs: row.specs,
      verdict,
      commit: results.commit,
      tests: tests.map((test) => ({
        file: test.file,
        title: test.title,
        status: test.status,
      })),
    };
    writeFileSync(path.join(outDir, `${row.id}.json`), `${JSON.stringify(payload, null, 2)}\n`);
    if (verdict === "missing") failures.push(`${row.id}: no test in this run carries @${row.id}`);
    else if (verdict === "fail") failures.push(`${row.id}: a tagged test did not pass`);
  }

  if (failures.length > 0) {
    console.error(`verify-feature: ${failures.length} shipped row(s) without a green test`);
    for (const failure of failures) console.error(`  ${failure}`);
    process.exit(1);
  }
  console.log(
    `verify-feature: ${evaluated} shipped row(s), ${passed} green${scoped ? `, scoped to ${scope.specs.length} spec(s)` : ""}, verdicts in .audit/evidence/features`,
  );
}

const args = process.argv.slice(2);
const fromIndex = args.indexOf("--from-results");
if (args.includes("--help") || args.includes("-h")) {
  console.log(`verify-feature: one verdict for one shipped feature row.

Usage
  node scripts/verify-feature.mjs <ID>
  node scripts/verify-feature.mjs --from-results <file>

Exit
  0  pass, with the evidence directory and a verdict file
  1  the tagged test ran and failed, or a row in scope had no green test
  2  blocked: unknown or planned row, app not up, or no evidence written

<ID> is a row id from docs/FEATURES.md whose status is shipped. A planned row has no
test to run. --from-results reads a merged .audit/evidence/e2e-results.json written by
pnpm test:e2e, and writes .audit/evidence/features/<ID>.json for every row in scope.`);
  process.exit(0);
}
if (fromIndex >= 0) {
  const file = args[fromIndex + 1];
  if (file === undefined) blocked("--from-results needs a result file path");
  fromResults(file);
} else {
  const [id, ...extra] = args;
  if (id === undefined || extra.length > 0) {
    blocked("usage: node scripts/verify-feature.mjs <ID> | --from-results <file>");
  }
  verifyOne(id);
}
