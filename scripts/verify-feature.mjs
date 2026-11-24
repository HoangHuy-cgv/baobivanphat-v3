import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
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

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(`verify-feature: one verdict for one shipped feature row.

Usage
  node scripts/verify-feature.mjs <ID>

Exit
  0  pass, with the evidence directory and a verdict file
  1  the tagged test ran and failed
  2  blocked: unknown or planned row, app not up, or no evidence written

<ID> is a row id from docs/FEATURES.md whose status is shipped. A planned row has no
test to run.`);
  process.exit(0);
}
const [id, ...extra] = args;
if (id === undefined || extra.length > 0) {
  blocked("usage: node scripts/verify-feature.mjs <ID>");
}
verifyOne(id);
