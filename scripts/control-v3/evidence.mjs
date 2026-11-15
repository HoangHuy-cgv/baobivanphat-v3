import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { EVIDENCE_DIR } from "../evidence-path.mjs";

export const DEFAULT_OUT = `${EVIDENCE_DIR}/control-v3`;

const UNSAFE = /[^a-zA-Z0-9_-]+/g;

function segment(value) {
  return String(value ?? "").replace(UNSAFE, "-");
}

/** One stem per run: the screen or phone, the command, the viewport it was asked for, the stamp. */
export function evidenceStem({ command, slug, phone, viewport, at = new Date() }) {
  const stamp = at.toISOString().replace(/[:.]/g, "-");
  const head = command === "session" ? ["session", segment(phone)] : [slug ?? "home", command];
  return [...head, ...(viewport ? [segment(viewport)] : []), stamp].join("-");
}

export function evidencePaths(dir, stem) {
  const base = path.join(dir, stem);
  return { png: `${base}.png`, json: `${base}.json`, stderr: `${base}.stderr`, exit: `${base}.exit` };
}

/** What the process writes to stderr, kept as bytes, so the file is the real stream. */
export function captureStderr() {
  const chunks = [];
  const write = process.stderr.write.bind(process.stderr);
  process.stderr.write = (chunk, encoding, callback) => {
    chunks.push(Buffer.from(chunk));
    return write(chunk, encoding, callback);
  };
  return {
    restore() {
      process.stderr.write = write;
    },
    text() {
      return Buffer.concat(chunks).toString("utf8");
    },
  };
}

function describe(error) {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * Run one command through the single path that leaves evidence on disk: the report,
 * the real stderr, then the process's own code last. `run` returns
 * `{ report, code, reason, keepsJson }`; `keepsJson` means the command already wrote
 * the .json it owns, as session does with its storageState.
 */
export async function record({ dir, stem, dryRun, plan, summary, run }) {
  const files = evidencePaths(dir, stem);
  if (dryRun) {
    console.log(JSON.stringify({ ...plan, stem, out: dir, files }, null, 2));
    return 0;
  }
  mkdirSync(dir, { recursive: true });
  const stderr = captureStderr();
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
  } finally {
    stderr.restore();
  }
  const printed = { stem, ...report, ...(reason === null ? {} : { error: reason }) };
  if (!keepsJson) writeFileSync(files.json, `${JSON.stringify(printed, null, 2)}\n`, "utf8");
  writeFileSync(files.stderr, stderr.text(), "utf8");
  writeFileSync(files.exit, `${code}\n`, "utf8");
  console.log(JSON.stringify(printed, null, 2));
  return code;
}
