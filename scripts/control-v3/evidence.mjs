import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const EVIDENCE_DIR = ".audit/evidence";

export const DEFAULT_OUT = `${EVIDENCE_DIR}/control-v3`;

const UNSAFE = /[^a-zA-Z0-9_-]+/g;

function segment(value) {
  return String(value ?? "").replace(UNSAFE, "-");
}

export function evidenceStem({
  command,
  slug,
  phone,
  viewport,
  at = new Date(),
}) {
  const stamp = at.toISOString().replace(/[:.]/g, "-");
  const head =
    command === "session"
      ? ["session", segment(phone)]
      : [slug ?? "home", command];
  return [...head, ...(viewport ? [segment(viewport)] : []), stamp].join("-");
}

export function evidencePaths(dir, stem) {
  const base = path.join(dir, stem);
  return { png: `${base}.png`, json: `${base}.json`, exit: `${base}.exit` };
}

function describe(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function record({ dir, stem, dryRun, plan, summary, run }) {
  const files = evidencePaths(dir, stem);
  if (dryRun) {
    console.log(JSON.stringify({ ...plan, stem, out: dir, files }, null, 2));
    return 0;
  }
  mkdirSync(dir, { recursive: true });
  let report = summary;
  let code = 0;
  let reason = null;
  let keepsJson = false;
  try {
    const outcome = await run({ files, summary });
    report = outcome.report ?? summary;
    code = outcome.code;
    reason = code === 0 ? null : (outcome.reason ?? "the run failed");
    keepsJson = outcome.keepsJson === true;
    if (reason !== null) console.error(`control-v3: ${reason}`);
  } catch (error) {
    code = 1;
    reason = describe(error);
    console.error(`control-v3: ${reason}`);
  }
  const printed = {
    stem,
    ...report,
    ...(reason === null ? {} : { error: reason }),
  };
  if (!keepsJson)
    writeFileSync(files.json, `${JSON.stringify(printed, null, 2)}\n`, "utf8");
  writeFileSync(files.exit, `${code}\n`, "utf8");
  console.log(JSON.stringify(printed, null, 2));
  return code;
}
