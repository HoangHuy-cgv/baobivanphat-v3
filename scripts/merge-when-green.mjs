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

const workflowFile = ".github/workflows/check.yml";
const gateConfigFile = "scripts/merge-gate.json";
const baseBranch = "main";
const api = "https://api.github.com";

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
  return requiredJobs(readFileSync(path.join(root, workflowFile), "utf8"));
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

const verdictPattern = /^VERDICT: (ACCEPT|REJECT|ESCALATE) ([0-9a-f]{7,40})$/;

export function decideVerdict({ comments, owner, headSha }) {
  const lines = [];
  const ordered = comments
    .filter((comment) => comment?.user?.login === owner && comment.user.type !== "Bot")
    .sort((left, right) => Number(left.id) - Number(right.id));
  let newest = null;
  for (const comment of ordered) {
    for (const line of (comment.body ?? "").split(/\r?\n/)) {
      const match = verdictPattern.exec(line.trim());
      if (match) newest = { outcome: match[1].toUpperCase(), sha: match[2].toLowerCase() };
    }
  }
  const head = headSha.toLowerCase();
  if (newest === null) {
    return { allowed: false, lines, reason: `no judge ACCEPT for head ${short(headSha)}` };
  }
  lines.push(`  judge ${newest.outcome} ${short(newest.sha)}`);
  if (newest.outcome !== "ACCEPT") {
    return { allowed: false, lines, reason: `judge verdict is ${newest.outcome} for head ${short(headSha)}` };
  }
  if (!head.startsWith(newest.sha)) {
    return {
      allowed: false,
      lines,
      reason: `judge verdict targets ${short(newest.sha)}, head is ${short(headSha)}`,
    };
  }
  lines.push(`  ok    judge ACCEPT for head ${short(headSha)}`);
  return { allowed: true, lines, reason: null };
}

export const JUDGE_EXEMPT_FILES = [
  "scripts/clean.mjs",
  "scripts/clean-targets.mjs",
  "scripts/evidence-path.mjs",
  "docs/tech/stack.md",
  "docs/tech/module-spec.md",
  "tests/unit/cli-doc.test.ts",
  "tests/unit/parse-material-spec.test.ts",
];

export const JUDGE_NEVER_EXEMPT = [
  /^\.github\//,
  /^scripts\/d1-/,
  /^scripts\/lib\//,
  /^scripts\/control-v3/,
  /^scripts\/check/,
  /^scripts\/merge/,
  /^scripts\/judge/,
  /^scripts\/run-e2e/,
  /^scripts\/e2e-/,
];

export function needsJudge(files) {
  if (files.length === 0) return true;
  if (files.some((file) => JUDGE_NEVER_EXEMPT.some((pattern) => pattern.test(file)))) return true;
  return files.some((file) => !JUDGE_EXEMPT_FILES.includes(file));
}

export const JUDGE_CONTEXT = "judge";

export function decideJudgeStatus({ statuses, judgeLogin, authorLogin, headSha }) {
  const lines = [];
  const refuse = (reason) => ({ allowed: false, lines, reason });
  if (judgeLogin.toLowerCase() === (authorLogin ?? "").toLowerCase()) {
    return refuse(`judge login ${judgeLogin} is the pr author, so the verdict would be self-issued`);
  }
  const head = headSha.toLowerCase();
  const judged = statuses
    .filter((status) => status?.context === JUDGE_CONTEXT)
    .filter((status) => (status.creator?.login ?? "").toLowerCase() === judgeLogin.toLowerCase())
    .filter((status) => (status.url ?? "").toLowerCase().endsWith(`/statuses/${head}`))
    .sort((left, right) => Number(right.id) - Number(left.id));
  const newest = judged[0];
  if (newest === undefined) {
    return refuse(`no ${JUDGE_CONTEXT} status by ${judgeLogin} on head ${short(headSha)}`);
  }
  lines.push(`  judge ${newest.state} by ${judgeLogin} on ${short(headSha)}`);
  if (newest.state !== "success") {
    return refuse(`${JUDGE_CONTEXT} status by ${judgeLogin} is ${newest.state} on head ${short(headSha)}`);
  }
  lines.push(`  ok    judge ACCEPT by ${judgeLogin} for head ${short(headSha)}`);
  return { allowed: true, lines, reason: null };
}

export function resolveJudgeLogin({ configured, env }) {
  const fromConfig = (configured ?? "").trim();
  const fromEnv = (env ?? "").trim();
  if (fromConfig !== "" && fromEnv !== "" && fromConfig.toLowerCase() !== fromEnv.toLowerCase()) {
    return { login: null, error: `JUDGE_LOGIN ${fromEnv} differs from ${gateConfigFile} judgeLogin ${fromConfig} on ${baseBranch}` };
  }
  return { login: fromConfig || fromEnv || null, error: null };
}

export const FORGEABLE_WARNING = [
  "merge-gate: WARNING: no judge login is configured, so the judge verdict is read from an owner comment.",
  "merge-gate: WARNING: every bot posts as the owner, so that verdict is FORGEABLE. Set judgeLogin in",
  "merge-gate: WARNING: scripts/merge-gate.json on main (docs/tech/gates.md, Judge identity) to make the gate strict.",
];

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

async function readGateConfig(token, repo) {
  const read = await call(token, "GET", `/repos/${repo}/contents/${gateConfigFile}?ref=${baseBranch}`);
  if (read.status === 404) return { judgeLogin: "", error: null };
  if (read.status !== 200 || typeof read.data?.content !== "string") {
    return { judgeLogin: "", error: `${gateConfigFile} on ${baseBranch} could not be read (${read.status})` };
  }
  try {
    const parsed = JSON.parse(Buffer.from(read.data.content, "base64").toString("utf8"));
    return { judgeLogin: typeof parsed.judgeLogin === "string" ? parsed.judgeLogin : "", error: null };
  } catch {
    return { judgeLogin: "", error: `${gateConfigFile} on ${baseBranch} is not valid JSON` };
  }
}

async function readJudge(token, repo, pr, headSha, authorLogin) {
  const config = await readGateConfig(token, repo);
  if (config.error) return { error: config.error };
  const resolved = resolveJudgeLogin({ configured: config.judgeLogin, env: process.env.JUDGE_LOGIN });
  if (resolved.error) return { error: resolved.error };
  if (resolved.login !== null) {
    const statuses = [];
    let page = 1;
    let more = true;
    while (more && page <= 10) {
      const listed = await call(token, "GET", `/repos/${repo}/commits/${headSha}/statuses?per_page=100&page=${page}`);
      if (listed.status !== 200 || !Array.isArray(listed.data)) {
        return { error: `statuses for ${short(headSha)} could not be read (${listed.status})` };
      }
      statuses.push(...listed.data);
      more = listed.data.length === 100;
      page += 1;
    }
    return { verdict: decideJudgeStatus({ statuses, judgeLogin: resolved.login, authorLogin, headSha }) };
  }
  for (const line of FORGEABLE_WARNING) console.log(line);
  const comments = [];
  let page = 1;
  let more = true;
  while (more && page <= 10) {
    const listed = await call(token, "GET", `/repos/${repo}/issues/${pr}/comments?per_page=100&page=${page}`);
    if (listed.status !== 200 || !Array.isArray(listed.data)) {
      return { error: `comments for pr #${pr} could not be read (${listed.status})` };
    }
    comments.push(...listed.data);
    more = listed.data.length === 100;
    page += 1;
  }
  return { verdict: decideVerdict({ comments, owner: repo.split("/")[0], headSha }) };
}

function fail(reason) {
  console.log(`merge-gate: refused: ${reason}`);
  return 1;
}

async function main(argv) {
  const parsed = parseArgs(argv);
  if (parsed.error) return fail(parsed.error);
  const { pr, sha, dryRun } = parsed.args;

  const required = requiredJobsFromDisk(process.cwd());
  if (required.length === 0) return fail(`${workflowFile} names no unconditional job, so nothing proves a commit`);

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
  } else {
    console.log(`merge-gate: commit ${short(headSha)}${dryRun ? " (dry run)" : ""}`);
  }

  console.log(`merge-gate: required ${required.join(", ")}`);

  if (pr !== null) {
    const files = [];
    let filePage = 1;
    let moreFiles = true;
    while (moreFiles && filePage <= 10) {
      const listed = await call(token, "GET", `/repos/${repo}/pulls/${pr}/files?per_page=100&page=${filePage}`);
      if (listed.status !== 200 || !Array.isArray(listed.data)) {
        return fail(`files for pr #${pr} could not be read (${listed.status})`);
      }
      for (const entry of listed.data) {
        files.push(entry.filename ?? "");
        if (typeof entry.previous_filename === "string" && entry.previous_filename !== "") {
          files.push(entry.previous_filename);
        }
      }
      moreFiles = listed.data.length === 100;
      filePage += 1;
    }
    if (moreFiles) {
      return fail(`files for pr #${pr} exceed 1000 entries; split the PR so every file is judged`);
    }
    if (!needsJudge(files)) {
      console.log("  judge skipped: every file is on JUDGE_EXEMPT_FILES");
    } else {
      const judge = await readJudge(token, repo, pr, headSha, prState.user?.login ?? "");
      if (judge.error) return fail(judge.error);
      for (const line of judge.verdict.lines) console.log(line);
      if (!judge.verdict.allowed) return fail(judge.verdict.reason);
    }
  } else {
    console.log("merge-gate: judge not checked without --pr");
  }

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
