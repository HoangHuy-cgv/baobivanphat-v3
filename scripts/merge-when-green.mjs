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
  return workflowFiles.flatMap((file) => requiredJobs(readFileSync(path.join(root, file), "utf8")));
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

export const NO_HUMAN_FILES = [
  "scripts/clean.mjs",
  "docs/tech/stack.md",
  "docs/tech/module-spec.md",
  "tests/unit/cli-doc.test.ts",
  "tests/unit/parse-material-spec.test.ts",
];

export const GATE_PATHS = [
  /^\.github\//,
  /^\.githooks\//,
  /^drizzle\//,
  /^scripts\/d1-/,
  /^scripts\/lib\//,
  /^scripts\/control-v3/,
  /^scripts\/check/,
  /^scripts\/merge/,
  /^scripts\/run-e2e/,
  /^scripts\/e2e-/,
  /^tests\/unit\/merge-gate\.test\.ts$/,
  /^docs\/tech\/gates\.md$/,
  /^docs\/decisions\.tsv$/,
  /^(package\.json|pnpm-lock\.yaml|tsconfig\.json|eslint\.config\.js|vite\.config\.[a-z]+|index\.html)$/,
];

const PRODUCT_PATHS = [/^src\//, /^app\//, /^api\//, /^tests\//, /^docs\//, /^public\//];

export function needsHuman(files) {
  if (files.length === 0) return true;
  return files.some((file) => {
    if (NO_HUMAN_FILES.includes(file)) return false;
    if (GATE_PATHS.some((pattern) => pattern.test(file))) return true;
    return !PRODUCT_PATHS.some((pattern) => pattern.test(file));
  });
}

export const REVIEW_APPROVAL = "APPROVED";

export function decideReviewApproval({ reviews, reviewLogin, authorLogin, headSha }) {
  const lines = [];
  const refuse = (reason) => ({ allowed: false, lines, reason });
  const login = (reviewLogin ?? "").trim();
  if (login === "") return refuse("no review login is configured");
  if (login.toLowerCase() === (authorLogin ?? "").toLowerCase()) {
    return refuse(`review login ${login} is the pr author, so the approval would be self-issued`);
  }
  const head = headSha.toLowerCase();
  const byLogin = reviews
    .filter((review) => (review?.user?.login ?? "").toLowerCase() === login.toLowerCase())
    .sort((left, right) => Number(right.id) - Number(left.id));
  const newest = byLogin[0];
  if (newest === undefined) return refuse(`no review by ${login} on pr head ${short(headSha)}`);
  const reviewed = (newest.commit_id ?? "").toLowerCase();
  lines.push(`  review ${newest.state} by ${login} on ${short(reviewed)}`);
  if (reviewed !== head) {
    return refuse(`review by ${login} is on ${short(reviewed)}, not the head ${short(headSha)}`);
  }
  if (newest.state !== REVIEW_APPROVAL) {
    return refuse(`review by ${login} is ${newest.state}, not APPROVED`);
  }
  lines.push(`  ok    approval by ${login} for head ${short(headSha)}`);
  return { allowed: true, lines, reason: null };
}

export function resolveReviewLogin({ configured }) {
  const login = (configured ?? "").trim();
  if (login === "") {
    return {
      login: null,
      error: `no review login is configured: set reviewLogin in ${gateConfigFile} on ${baseBranch} (docs/tech/gates.md, Review approval)`,
    };
  }
  return { login, error: null };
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

async function readGateConfig(token, repo) {
  const read = await call(token, "GET", `/repos/${repo}/contents/${gateConfigFile}?ref=${baseBranch}`);
  if (read.status === 404) return { reviewLogin: "", error: null };
  if (read.status !== 200 || typeof read.data?.content !== "string") {
    return { reviewLogin: "", error: `${gateConfigFile} on ${baseBranch} could not be read (${read.status})` };
  }
  try {
    const parsed = JSON.parse(Buffer.from(read.data.content, "base64").toString("utf8"));
    return { reviewLogin: typeof parsed.reviewLogin === "string" ? parsed.reviewLogin : "", error: null };
  } catch {
    return { reviewLogin: "", error: `${gateConfigFile} on ${baseBranch} is not valid JSON` };
  }
}

async function readApproval(token, repo, pr, headSha, authorLogin) {
  const config = await readGateConfig(token, repo);
  if (config.error) return { error: config.error };
  const resolved = resolveReviewLogin({ configured: config.reviewLogin });
  if (resolved.error) return { error: resolved.error };
  const reviews = [];
  let page = 1;
  let more = true;
  while (more && page <= 10) {
    const listed = await call(token, "GET", `/repos/${repo}/pulls/${pr}/reviews?per_page=100&page=${page}`);
    if (listed.status !== 200 || !Array.isArray(listed.data)) {
      return { error: `reviews for pr #${pr} could not be read (${listed.status})` };
    }
    reviews.push(...listed.data);
    more = listed.data.length === 100;
    page += 1;
  }
  return { verdict: decideReviewApproval({ reviews, reviewLogin: resolved.login, authorLogin, headSha }) };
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
      return fail(`files for pr #${pr} exceed 1000 entries; split the PR so every file gets a verdict`);
    }
    if (!needsHuman(files)) {
      console.log("  approval skipped: no gate-class path changed, CI is the verdict");
    } else {
      const approval = await readApproval(token, repo, pr, headSha, prState.user?.login ?? "");
      if (approval.error) return fail(approval.error);
      for (const line of approval.verdict.lines) console.log(line);
      if (!approval.verdict.allowed) return fail(approval.verdict.reason);
    }
  } else {
    console.log("merge-gate: approval not checked without --pr");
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
