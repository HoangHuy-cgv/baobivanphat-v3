#!/usr/bin/env node
// Ask GitHub whether this commit is a merged pull request whose head checks are
// green. Exit 0 means the deploy may skip the duplicate pnpm check; any other
// outcome exits 1 and the caller runs the check.
const owner = "HoangHuy-cgv";
const repo = "baobivanphat-v3";
const sha = process.env.WORKERS_CI_COMMIT_SHA || "";
const token = process.env.GITHUB_READ_TOKEN || "";

const runCheck = (reason) => {
  console.log(reason);
  process.exit(1);
};

if (!sha) runCheck("deploy gate: WORKERS_CI_COMMIT_SHA is missing; run pnpm check");
if (!token) runCheck("deploy gate: GITHUB_READ_TOKEN is missing; run pnpm check");

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "openbot-deploy-gate",
};

const get = async (path) => {
  const response = await fetch(`https://api.github.com${path}`, {
    headers,
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`${response.status} ${path}`);
  return response.json();
};

try {
  const pulls = await get(`/repos/${owner}/${repo}/commits/${sha}/pulls`);
  const sameCommit = (value) => value === sha || value.startsWith(sha);
  const pr = pulls.find((entry) => entry.merged_at && sameCommit(entry.merge_commit_sha));
  if (!pr) runCheck(`deploy gate: ${sha} is not a merged PR commit; run pnpm check`);

  const data = await get(`/repos/${owner}/${repo}/commits/${pr.head.sha}/check-runs?per_page=100`);
  const runs = data.check_runs || [];
  const required = ["scope", "check", "browser", "ui_review"];
  const failed = required.filter((name) => {
    const run = runs.find((entry) => entry.name === name);
    if (!run) return true;
    if (name === "check") return run.conclusion !== "success";
    return !["success", "skipped"].includes(run.conclusion);
  });
  if (failed.length) {
    runCheck(`deploy gate: ${failed.join(", ")} not green on ${pr.head.sha}; run pnpm check`);
  }
  console.log(`deploy gate: PR #${pr.number} head ${pr.head.sha} is green; skip pnpm check`);
  process.exit(0);
} catch (error) {
  runCheck(`deploy gate: GitHub read failed (${error.message}); run pnpm check`);
}
