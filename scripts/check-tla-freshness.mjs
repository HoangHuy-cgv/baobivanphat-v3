import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "..");
const HASHES = path.join(import.meta.dirname, "tla-model-hashes.json");
const DIRS = [
  ".agents/skills/cash-voucher-invariants",
  ".agents/skills/order-production-delivery-invariants/model",
];

function sha16(file) {
  return createHash("sha256")
    .update(readFileSync(file))
    .digest("hex")
    .slice(0, 16);
}

export function collectModels() {
  const models = [];
  for (const dir of DIRS) {
    const abs = path.join(root, dir);
    for (const f of readdirSync(abs)
      .filter((x) => x.endsWith(".tla"))
      .sort()) {
      models.push(path.join(dir, f));
    }
  }
  return models;
}

export function checkFreshness() {
  const recorded = JSON.parse(readFileSync(HASHES, "utf8"));
  const failures = [];
  for (const rel of collectModels()) {
    const abs = path.join(root, rel);
    const cfgs = readdirSync(path.dirname(abs)).filter((f) =>
      f.endsWith(".cfg"),
    );
    if (cfgs.length === 0) failures.push(`${rel}: no .cfg beside model`);
    const want = recorded[rel];
    if (!want)
      failures.push(
        `${rel}: missing hash entry (update scripts/tla-model-hashes.json)`,
      );
    else if (want !== sha16(abs))
      failures.push(
        `${rel}: model changed since last TLC proof (hash ${want} != ${sha16(abs)}); re-run TLC and update hash`,
      );
  }
  for (const rel of Object.keys(recorded)) {
    if (!existsSync(path.join(root, rel)))
      failures.push(`${rel}: recorded but missing on disk`);
  }
  return failures;
}

// Guarded configs only: the ones asserting the fixed design, never *-broken / v1-*.
const TLC_RUNS = [
  [
    ".agents/skills/cash-voucher-invariants",
    "CashVoucherRefundDirectFull.cfg",
    "CashVoucherRefundDirect.tla",
  ],
  [
    ".agents/skills/cash-voucher-invariants",
    "CashVoucherAllocateRecheck.cfg",
    "CashVoucherAllocate.tla",
  ],
  [
    ".agents/skills/cash-voucher-invariants",
    "CashVoucherLifecycle.cfg",
    "CashVoucherLifecycle.tla",
  ],
  [
    ".agents/skills/order-production-delivery-invariants/model",
    "v2-fixed.cfg",
    "OrderProductionDelivery.tla",
  ],
];

export function runTlc(jar) {
  for (const [dir, cfg, tla] of TLC_RUNS) {
    const abs = path.join(root, dir);
    execFileSync(
      "java",
      [
        "-cp",
        jar,
        "tlc2.TLC",
        "-config",
        path.join(abs, cfg),
        "-workers",
        "auto",
        "-terse",
        path.join(abs, tla),
      ],
      { stdio: "inherit" },
    );
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const failures = checkFreshness();
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(
    `tla freshness: ${collectModels().length} models match recorded hashes`,
  );
  if (process.argv.includes("--run-tlc")) {
    const jar =
      process.env.TLA_JAR ||
      path.join(process.env.HOME ?? "", "dev/artifacts/tla/tla2tools.jar");
    if (!existsSync(jar)) {
      console.error(`TLA_JAR not found: ${jar}`);
      process.exit(1);
    }
    runTlc(jar);
    console.log("tlc: guarded configs passed");
  }
}
