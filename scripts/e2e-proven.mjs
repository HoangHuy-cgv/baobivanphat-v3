import path from "node:path";
import { fileURLToPath } from "node:url";
import { decide, requiredJobsFromDisk, short } from "./merge-when-green.mjs";

export function proven({ sha, pulls, mergedTree, headTree, checkRuns, required }) {
  const pr = Array.isArray(pulls) ? pulls.find((entry) => entry.merged_at && entry.merge_commit_sha === sha) : undefined;
  if (!pr) return { proven: false, reason: `no merged PR has merge commit ${short(sha)}` };
  const headSha = pr.head.sha;
  if (!mergedTree || !headTree || mergedTree !== headTree) {
    return { proven: false, reason: `tree of ${short(sha)} differs from PR #${pr.number} head ${short(headSha)}` };
  }
  const verdict = decide({ required, runs: Array.isArray(checkRuns) ? checkRuns : [], headSha, currentHeadSha: headSha });
  if (!verdict.allowed) return { proven: false, reason: `PR #${pr.number} head ${short(headSha)}: ${verdict.reason}` };
  return { proven: true, reason: `tree of ${short(sha)} equals PR #${pr.number} head ${short(headSha)}, whose required jobs passed` };
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const sha = process.env.GITHUB_SHA;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !sha || !token) return { proven: false, reason: "no GitHub context" };
  const get = async (route) => {
    const response = await fetch(`https://api.github.com${route}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    });
    return response.ok ? response.json() : null;
  };
  const pulls = await get(`/repos/${repo}/commits/${sha}/pulls`);
  const pr = Array.isArray(pulls) ? pulls.find((entry) => entry.merged_at && entry.merge_commit_sha === sha) : undefined;
  const headSha = pr?.head?.sha;
  const [merged, head, checks] = headSha
    ? await Promise.all([
        get(`/repos/${repo}/git/commits/${sha}`),
        get(`/repos/${repo}/git/commits/${headSha}`),
        get(`/repos/${repo}/commits/${headSha}/check-runs?per_page=100`),
      ])
    : [null, null, null];
  const root = path.resolve(import.meta.dirname, "..");
  return proven({
    sha,
    pulls,
    mergedTree: merged?.tree?.sha,
    headTree: head?.tree?.sha,
    checkRuns: checks?.check_runs,
    required: requiredJobsFromDisk(root),
  });
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await main();
  console.error(`e2e-proven: ${result.reason}${result.proven ? "" : ", so the suite runs"}`);
  console.log(result.proven ? "true" : "false");
}
