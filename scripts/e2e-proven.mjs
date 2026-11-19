import path from "node:path";
import { decide, requiredJobsFromDisk, short } from "./merge-when-green.mjs";

const root = path.resolve(import.meta.dirname, "..");
const repo = process.env.GITHUB_REPOSITORY;
const sha = process.env.GITHUB_SHA;
const token = process.env.GITHUB_TOKEN;

function say(proven, reason) {
  console.error(`e2e-proven: ${reason}`);
  console.log(proven ? "true" : "false");
  process.exit(0);
}

async function get(route) {
  const response = await fetch(`https://api.github.com${route}`, {
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
  });
  return response.ok ? response.json() : null;
}

if (!repo || !sha || !token) say(false, "no GitHub context, so the suite runs");
const pulls = await get(`/repos/${repo}/commits/${sha}/pulls`);
const pr = Array.isArray(pulls) ? pulls.find((entry) => entry.merged_at && entry.merge_commit_sha === sha) : undefined;
if (!pr) say(false, `no merged PR has merge commit ${short(sha)}, so the suite runs`);
const headSha = pr.head.sha;
const [merged, head] = await Promise.all([get(`/repos/${repo}/git/commits/${sha}`), get(`/repos/${repo}/git/commits/${headSha}`)]);
if (!merged || !head || merged.tree.sha !== head.tree.sha) {
  say(false, `tree of ${short(sha)} differs from PR #${pr.number} head ${short(headSha)}, so the suite runs`);
}
const checks = await get(`/repos/${repo}/commits/${headSha}/check-runs?per_page=100`);
const verdict = decide({ required: requiredJobsFromDisk(root), runs: checks?.check_runs ?? [], headSha, currentHeadSha: headSha });
if (!verdict.allowed) say(false, `PR #${pr.number} head ${short(headSha)}: ${verdict.reason}, so the suite runs`);
say(true, `tree of ${short(sha)} equals PR #${pr.number} head ${short(headSha)}, whose required jobs passed`);
