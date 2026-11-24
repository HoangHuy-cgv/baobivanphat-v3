// #merge-gate
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {}
}

const workflowFiles = [".github/workflows/check.yml", ".github/workflows/pr-body.yml"];
const baseBranch = "main";
const api = "https://api.github.com";

export const MAIN_FIX_LABEL = "main-fix";

export function mainFixLabeled(pr) {
  const labels = Array.isArray(pr?.labels) ? pr.labels : [];
  return labels.some((label) => (typeof label === "string" ? label : label?.name) === MAIN_FIX_LABEL);
}

export function requiredJobs(workflow) {
  const lines = workflow.split(/\r?\n/);
  const start = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (start < 0) return [];
  const jobs = [];
  let job = null;
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^\S/.test(line)) break;
    const head = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (head) {
      job = { id: head[1], name: head[1], conditional: false, inMatrix: false, shardIndex: [], shardTotal: "" };
      jobs.push(job);
      continue;
    }
    if (job === null) continue;
    if (/^ {4}if:/.test(line)) job.conditional = true;
    if (/^ {4,}matrix:\s*$/.test(line)) job.inMatrix = true;
    const shardIndex = /^ {6,}shardIndex:\s*\[(.+)\]\s*$/.exec(line);
    if (shardIndex && job.inMatrix) job.shardIndex = shardIndex[1].split(",").map((entry) => entry.trim()).filter(Boolean);
    const shardTotal = /^ {6,}shardTotal:\s*\[(.+)\]\s*$/.exec(line);
    if (shardTotal && job.inMatrix) job.shardTotal = shardTotal[1].split(",").map((entry) => entry.trim()).filter(Boolean)[0] ?? "";
    const display = /^ {4}name:\s*(.+?)\s*$/.exec(line);
    if (display) job.name = display[1].replace(/^["']|["']$/g, "");
  }
  return jobs
    .filter((entry) => !entry.conditional)
    .flatMap((entry) => {
      if (entry.shardIndex.length > 0 && entry.shardTotal !== "") {
        return entry.shardIndex.map((shard) => `${entry.name} (${shard}, ${entry.shardTotal})`);
      }
      return [entry.name];
    });
}

export function requiredJobsFromDisk(root) {
  return workflowFiles.flatMap((file) => requiredJobs(readFileSync(path.join(root, file), "utf8")));
}

export function requiredJobsFromTexts(texts) {
  return texts.flatMap(requiredJobs);
}

async function requiredJobsAtHead(token, repo, headSha) {
  const texts = [];
  for (const file of workflowFiles) {
    const read = await call(token, "GET", `/repos/${repo}/contents/${file}?ref=${headSha}`);
    if (read.status !== 200 || read.data === null || typeof read.data.content !== "string") return null;
    texts.push(Buffer.from(read.data.content, "base64").toString("utf8"));
  }
  return requiredJobsFromTexts(texts);
}

export function short(sha) {
  return typeof sha === "string" ? sha.slice(0, 7) : "none";
}

function latest(runs, name) {
  const named = runs.filter((run) => run.name === name);
  if (named.length === 0) return null;
  return named.reduce((newest, run) => (Number(run.id) > Number(newest.id) ? run : newest));
}

export function decide({ required, runs, headSha, currentHeadSha }) {
  const lines = [];
  const refuse = (reason) => {
    lines.push(`  stop  ${reason}`);
    return { allowed: false, lines, reason };
  };
  for (const name of required) {
    const run = latest(runs, name);
    if (run === null) return refuse(`${name} has no check run on ${short(headSha)}`);
    lines.push(`  run   ${name}  ${run.status ?? "unknown"}  ${run.conclusion ?? "no conclusion"}`);
    if (run.status !== "completed") {
      return refuse(`${name} is ${run.status ?? "not completed"} on ${short(headSha)}, not completed`);
    }
    if (run.conclusion !== "success") {
      return refuse(`${name} concluded ${run.conclusion ?? "nothing"} on ${short(headSha)}, not success`);
    }
    lines.push(`  pass  ${name}  ${run.conclusion}`);
  }
  if (currentHeadSha !== headSha) {
    return refuse(`head moved from ${short(headSha)} to ${short(currentHeadSha)} after the checks`);
  }
  lines.push(`  ok    head unchanged at ${short(headSha)}`);
  return { allowed: true, lines, reason: null };
}

export async function waitForMainGreen(token, repo, options = {}) {
  const timeoutMs = options.timeoutMs ?? 10 * 60 * 1000;
  const intervalMs = options.intervalMs ?? 15 * 1000;
  const started = Date.now();
  for (;;) {
    const read = await call(token, "GET", `/repos/${repo}/actions/workflows/check.yml/runs?branch=main&per_page=1`);
    if (read.status !== 200 || read.data === null || !Array.isArray(read.data.workflow_runs)) {
      return { ok: false, reason: `main check runs could not be read (${read.status})` };
    }
    const run = read.data.workflow_runs[0] ?? null;
    if (run === null) return { ok: true, reason: "main has no check run yet" };
    if (run.status === "completed") {
      return run.conclusion === "success"
        ? { ok: true, reason: `main ${run.head_sha?.slice(0, 7) ?? ""} is green` }
        : { ok: false, reason: `main concluded ${run.conclusion ?? "nothing"} on ${run.head_sha?.slice(0, 7) ?? "unknown"}` };
    }
    if (Date.now() - started >= timeoutMs) {
      return { ok: false, reason: `main is still ${run.status} on ${run.head_sha?.slice(0, 7) ?? "unknown"} after ${Math.round(timeoutMs / 60000)} minutes` };
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

export function repoSlug() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  const remote = spawnSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" });
  const url = (remote.stdout ?? "").trim();
  const match = /github\.com[:/]+([^/]+)\/([^/]+?)(?:\.git)?$/.exec(url);
  if (!match) return null;
  return `${match[1]}/${match[2]}`;
}

function parseArgs(argv) {
  const args = { pr: null, sha: null, dryRun: false };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--dry-run") args.dryRun = true;
    else if (flag === "--pr") args.pr = argv[index += 1] ?? null;
    else if (flag === "--sha") args.sha = argv[index += 1] ?? null;
    else return { error: `unknown argument ${flag}` };
  }
  if (args.pr !== null && !/^\d+$/.test(args.pr)) return { error: `--pr needs a number, got ${args.pr}` };
  if (args.pr === null && args.sha === null) return { error: "--pr <n> is required" };
  if (args.pr !== null && args.sha !== null) return { error: "pass --pr or --sha, not both" };
  if (args.sha !== null && !args.dryRun) return { error: "--sha needs --dry-run; a merge needs --pr" };
  return { args };
}

export async function call(token, method, route, body) {
  const response = await fetch(`${api}${route}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "content-type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data = null;
  try {
    data = text === "" ? null : JSON.parse(text);
  } catch {
    data = null;
  }
  return { status: response.status, data };
}

function fail(reason) {
  console.log(`merge-gate: refused: ${reason}`);
  return 1;
}

async function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.error) return fail(parsed.error);
  const { pr, sha, dryRun } = parsed.args;

  let required = requiredJobsFromDisk(process.cwd());
  if (required.length === 0) return fail(`${workflowFiles.join(" and ")} name no unconditional job, so nothing proves a commit`);

  const token = process.env.GH_TOKEN;
  if (!token) return fail("GH_TOKEN is not set, so GitHub cannot be read");

  const repo = repoSlug();
  if (!repo) return fail("origin is not a github.com remote, so the repository is unknown");

  let headSha = sha;
  let prState = null;
  if (pr !== null) {
    const read = await call(token, "GET", `/repos/${repo}/pulls/${pr}`);
    if (read.status !== 200 || read.data === null) {
      return fail(`pr #${pr} could not be read (${read.status}${read.data?.message ? `: ${read.data.message}` : ""})`);
    }
    prState = read.data;
    headSha = prState.head?.sha;
    console.log(
      `merge-gate: pr #${pr} ${prState.state}, base ${prState.base?.ref}, head ${short(headSha)}`,
    );
    if (prState.state !== "open") return fail(`pr #${pr} is ${prState.state}, not open`);
    if (prState.base?.ref !== baseBranch) return fail(`pr #${pr} targets ${prState.base?.ref}, not ${baseBranch}`);
    const fromHead = await requiredJobsAtHead(token, repo, headSha);
    if (fromHead !== null && fromHead.length > 0) {
      required = fromHead;
      console.log("merge-gate: required list read from the pull request head");
    } else {
      console.log("merge-gate: required list read from the checkout");
    }
  } else {
    console.log(`merge-gate: commit ${short(headSha)}${dryRun ? " (dry run)" : ""}`);
  }

  const allowRedMain = pr !== null && mainFixLabeled(prState);
  if (allowRedMain) console.log(`merge-gate: ${MAIN_FIX_LABEL} label present; the main-green wait is skipped`);

  console.log(`merge-gate: required ${required.join(", ")}`);

  const checks = await call(token, "GET", `/repos/${repo}/commits/${headSha}/check-runs?per_page=100`);
  if (checks.status !== 200 || checks.data === null || !Array.isArray(checks.data.check_runs)) {
    return fail(`check runs for ${short(headSha)} could not be read (${checks.status})`);
  }

  let currentHeadSha = headSha;
  if (pr !== null) {
    const reread = await call(token, "GET", `/repos/${repo}/pulls/${pr}`);
    if (reread.status !== 200 || reread.data === null) {
      return fail(`pr #${pr} could not be re-read (${reread.status})`);
    }
    currentHeadSha = reread.data.head?.sha;
  }

  const verdict = decide({ required, runs: checks.data.check_runs, headSha, currentHeadSha });
  for (const line of verdict.lines) console.log(line);
  if (!verdict.allowed) return fail(verdict.reason);

  if (pr !== null) {
    if (allowRedMain) {
      console.log(`merge-gate: ${MAIN_FIX_LABEL} label present; skipping the main-green wait`);
    } else {
      const mainHealth = await waitForMainGreen(token, repo);
      console.log(`merge-gate: ${mainHealth.reason}`);
      if (!mainHealth.ok) return fail(`main is not green: ${mainHealth.reason}`);
    }
  }

  if (dryRun) {
    console.log("merge-gate: allowed (dry run, nothing merged)");
    return 0;
  }

  const merged = await call(token, "PUT", `/repos/${repo}/pulls/${pr}/merge`, {
    sha: headSha,
    merge_method: "squash",
  });
  if (merged.status !== 200 || merged.data?.merged !== true) {
    const detail = merged.data?.message ?? `http ${merged.status}`;
    return fail(`github did not merge pr #${pr} (${detail})`);
  }
  console.log(`merge-gate: merged pr #${pr} at ${short(merged.data.sha ?? headSha)}`);
  return 0;
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
