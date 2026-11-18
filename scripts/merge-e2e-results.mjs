// #merge-e2e
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(import.meta.dirname, "..");

function fail(message) {
  console.error(`merge e2e: ${message}`);
  process.exit(1);
}

function load(file) {
  let data;
  try {
    data = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    fail(`${file} is not valid JSON (${error instanceof Error ? error.message : String(error)})`);
  }
  const shaped =
    data !== null &&
    typeof data === "object" &&
    data.schema === 2 &&
    typeof data.commit === "string" &&
    typeof data.commitDirty === "boolean" &&
    typeof data.startedAt === "string" &&
    typeof data.durationMs === "number" &&
    data.stats !== null &&
    typeof data.stats === "object" &&
    Array.isArray(data.specs) &&
    Array.isArray(data.tests);
  if (!shaped) fail(`${file} is not a schema 2 e2e result file`);
  return data;
}

export function mergeResults(shards) {
  if (shards.length === 0) throw new Error("merge e2e: no shard files given");
  const commit = shards[0].commit;
  for (const shard of shards) {
    if (shard.commit !== commit) {
      throw new Error(`merge e2e: shard records commit ${shard.commit}, expected ${commit}`);
    }
    if (shard.commitDirty !== false) throw new Error("merge e2e: a shard records a dirty tree");
  }
  const specs = new Map();
  for (const shard of shards) {
    for (const spec of shard.specs) {
      const prior = specs.get(spec.file);
      if (prior && prior.sha256 !== spec.sha256) {
        throw new Error(`merge e2e: ${spec.file} has two sha256 values across shards`);
      }
      specs.set(spec.file, spec);
    }
  }
  const tests = shards.flatMap((shard) => shard.tests);
  const stats = { expected: 0, unexpected: 0, skipped: 0, flaky: 0 };
  stats.expected = tests.length;
  for (const shard of shards) {
    stats.unexpected += shard.stats.unexpected;
    stats.skipped += shard.stats.skipped;
    stats.flaky += shard.stats.flaky;
  }
  const startedAt = shards.map((shard) => shard.startedAt).sort()[0];
  const durationMs = shards.reduce((sum, shard) => sum + shard.durationMs, 0);
  return {
    schema: 2,
    commit,
    commitDirty: false,
    startedAt,
    durationMs,
    stats,
    specs: [...specs.values()].sort((left, right) => (left.file < right.file ? -1 : 1)),
    tests,
  };
}

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outArg = outIndex >= 0 ? args[outIndex + 1] : null;
const inputs = args.filter((arg, index) => index !== outIndex && index !== outIndex + 1 && arg !== "--out");
const invoked = process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  if (!outArg) fail("usage: node scripts/merge-e2e-results.mjs --out <file> <shard> [<shard> ...]");
  if (inputs.length === 0) fail("no shard files given");
  try {
    const merged = mergeResults(inputs.map(load));
    const outFile = path.resolve(root, outArg);
    mkdirSync(path.dirname(outFile), { recursive: true });
    writeFileSync(outFile, `${JSON.stringify(merged, null, 2)}\n`);
    console.log(`merge e2e: ${merged.tests.length} tests over ${merged.specs.length} specs from ${inputs.length} shard(s)`);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}
