// #judge-post
import path from "node:path";
import { fileURLToPath } from "node:url";

import { call, JUDGE_CONTEXT, repoSlug, short } from "./merge-when-green.mjs";

if (typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile();
  } catch {}
}

const states = { ACCEPT: "success", REJECT: "failure" };

export function parseJudgeArgs(argv) {
  const args = { pr: null, verdict: null, reason: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--pr") args.pr = argv[index += 1] ?? null;
    else if (flag === "--verdict") args.verdict = argv[index += 1] ?? null;
    else if (flag === "--reason") args.reason = argv[index += 1] ?? "";
    else return { error: `unknown argument ${flag}` };
  }
  if (args.pr === null || !/^\d+$/.test(args.pr)) return { error: "--pr <n> is required" };
  if (args.verdict === null || !(args.verdict in states)) return { error: "--verdict ACCEPT|REJECT is required" };
  return { args };
}

export function judgeStatus({ verdict, headSha, reason }) {
  const line = `VERDICT: ${verdict} ${headSha}`;
  const description = reason === "" ? line : `${line} ${reason}`;
  return { state: states[verdict], context: JUDGE_CONTEXT, description: description.slice(0, 140) };
}

function fail(reason) {
  console.log(`judge-post: refused: ${reason}`);
  return 1;
}

async function main(argv) {
  const parsed = parseJudgeArgs(argv);
  if (parsed.error) return fail(parsed.error);
  const { pr, verdict, reason } = parsed.args;
  const token = process.env.JUDGE_GH_TOKEN;
  if (!token) return fail("JUDGE_GH_TOKEN is not set; the judge posts with its own token, never GH_TOKEN");
  const repo = repoSlug();
  if (!repo) return fail("origin is not a github.com remote, so the repository is unknown");
  const me = await call(token, "GET", "/user");
  if (me.status !== 200 || typeof me.data?.login !== "string") return fail(`JUDGE_GH_TOKEN could not read its user (${me.status})`);
  const read = await call(token, "GET", `/repos/${repo}/pulls/${pr}`);
  if (read.status !== 200 || read.data === null) return fail(`pr #${pr} could not be read (${read.status})`);
  const headSha = read.data.head?.sha;
  const author = read.data.user?.login ?? "";
  if (typeof headSha !== "string") return fail(`pr #${pr} has no head sha`);
  if (me.data.login.toLowerCase() === author.toLowerCase()) {
    return fail(`JUDGE_GH_TOKEN belongs to ${me.data.login}, the pr author; the judge needs its own account`);
  }
  const posted = await call(token, "POST", `/repos/${repo}/statuses/${headSha}`, judgeStatus({ verdict, headSha, reason }));
  if (posted.status !== 201) return fail(`github refused the ${JUDGE_CONTEXT} status (${posted.status}${posted.data?.message ? `: ${posted.data.message}` : ""})`);
  console.log(`judge-post: ${verdict} posted as ${me.data.login} on pr #${pr} head ${short(headSha)}`);
  return 0;
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
