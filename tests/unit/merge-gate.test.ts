import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { judgeStatus, parseJudgeArgs } from "../../scripts/judge-post.mjs";
import {
  decide,
  decideJudgeStatus,
  decideVerdict,
  JUDGE_EXEMPT_FILES,
  JUDGE_NEVER_EXEMPT,
  needsJudge,
  requiredJobs,
  requiredJobsFromDisk,
  resolveJudgeLogin,
  type CheckRun,
  type CommitStatus,
  type IssueComment,
} from "../../scripts/merge-when-green.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const required = ["check", "browser"];
const head = "a".repeat(40);
const owner = "HoangHuy-cgv";
const judgeLogin = "bbvp-judge";

function greenRuns(): CheckRun[] {
  return [
    { id: 11, name: "browser", status: "completed", conclusion: "success" },
    { id: 12, name: "check", status: "completed", conclusion: "success" },
  ];
}

function verdict(runs: CheckRun[], currentHeadSha = head) {
  return decide({ required, runs, headSha: head, currentHeadSha });
}

function comment(id: number, body: string, login = owner, type = "User"): IssueComment {
  return { id, body, user: { login, type } };
}

function judge(comments: IssueComment[], headSha = head) {
  return decideVerdict({ comments, owner, headSha });
}

function status(id: number, state: string, login = judgeLogin, sha = head, context = "judge"): CommitStatus {
  return { id, state, context, url: `https://api.github.com/repos/${owner}/baobivanphat-v3/statuses/${sha}`, creator: { login } };
}

function judgeByStatus(statuses: CommitStatus[], authorLogin = owner) {
  return decideJudgeStatus({ statuses, judgeLogin, authorLogin, headSha: head });
}

describe("merge gate", () => {
  it("allows a merge when every required job passed", () => {
    const result = verdict(greenRuns());
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
  });

  it("refuses when a required job has no check run", () => {
    const runs = greenRuns().filter((run) => run.name !== "browser");
    const result = verdict(runs);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("browser");
  });

  it("refuses when a required job concluded failure", () => {
    const runs = greenRuns().map((run) => (run.name === "browser" ? { ...run, conclusion: "failure" } : run));
    const result = verdict(runs);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("browser concluded failure");
  });

  it("refuses when a required job concluded skipped", () => {
    const runs = greenRuns().map((run) => (run.name === "browser" ? { ...run, conclusion: "skipped" } : run));
    const result = verdict(runs);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("browser concluded skipped");
  });

  it("refuses when the head moves after the checks", () => {
    const result = verdict(greenRuns(), "b".repeat(40));
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("head moved");
  });

  it("reads the latest run, so a re-run clears an earlier failure", () => {
    const runs: CheckRun[] = [
      ...greenRuns(),
      { id: 20, name: "browser", status: "completed", conclusion: "success" },
      { id: 19, name: "browser", status: "completed", conclusion: "failure" },
    ];
    expect(verdict(runs).allowed).toBe(true);
  });

  it("derives the required list from the real check.yml", () => {
    expect(requiredJobsFromDisk(root)).toEqual([
      "check",
      "browser (1, 3)",
      "browser (2, 3)",
      "browser (3, 3)",
      "merge-e2e",
    ]);
  });

  it("expands a matrix job into one required name per shard", () => {
    const workflow = [
      "jobs:",
      "  check:",
      "  browser:",
      "    strategy:",
      "      matrix:",
      "        shardIndex: [1, 2]",
      "        shardTotal: [2]",
    ].join("\n");
    expect(requiredJobs(workflow)).toEqual(["check", "browser (1, 2)", "browser (2, 2)"]);
  });

  it("keeps the bare name when the matrix has no shard axes", () => {
    const workflow = ["jobs:", "  browser:", "    strategy:", "      matrix:", "        os: [ubuntu]"].join("\n");
    expect(requiredJobs(workflow)).toEqual(["browser"]);
  });

  it("refuses when no judge verdict exists", () => {
    const result = judge([]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain(`no judge ACCEPT for head ${head.slice(0, 7)}`);
  });

  it("refuses a verdict for a stale head sha", () => {
    const result = judge([comment(1, `VERDICT: ACCEPT ${"b".repeat(40)}`)]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`judge verdict targets bbbbbbb, head is ${head.slice(0, 7)}`);
  });

  it("refuses a REJECT verdict", () => {
    const result = judge([comment(1, `VERDICT: REJECT ${head}`)]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`judge verdict is REJECT for head ${head.slice(0, 7)}`);
  });

  it("refuses an ESCALATE verdict", () => {
    const result = judge([comment(1, `VERDICT: ESCALATE ${head}`)]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`judge verdict is ESCALATE for head ${head.slice(0, 7)}`);
  });

  it("allows an ACCEPT for the current head", () => {
    const result = judge([comment(7, `noted\nVERDICT: ACCEPT ${head}\nnothing else`)]);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
    expect(result.lines).toContain(`  ok    judge ACCEPT for head ${head.slice(0, 7)}`);
  });

  it("a newer REJECT beats an older ACCEPT", () => {
    const result = judge([
      comment(42, `VERDICT: REJECT ${head}`),
      comment(41, `VERDICT: ACCEPT ${head}`),
    ]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`judge verdict is REJECT for head ${head.slice(0, 7)}`);
  });

  it("ignores verdict lines from bots and other users", () => {
    const result = judge([
      comment(1, `VERDICT: ACCEPT ${head}`, owner, "Bot"),
      comment(2, `VERDICT: ACCEPT ${head}`, "chatgpt-codex-connector"),
      comment(3, `VERDICT: ACCEPT ${head}`, "someone-else"),
    ]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`no judge ACCEPT for head ${head.slice(0, 7)}`);
  });

  it("accepts a seven-character prefix of the head sha", () => {
    const result = judge([comment(1, `VERDICT: ACCEPT ${head.slice(0, 7)}`)]);
    expect(result.allowed).toBe(true);
  });

  it("refuses a verdict line in another case", () => {
    const result = judge([comment(1, `verdict: accept ${head}`)]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`no judge ACCEPT for head ${head.slice(0, 7)}`);
  });

  it("ignores a verdict sha shorter than seven characters", () => {
    const result = judge([comment(1, `VERDICT: ACCEPT ${head.slice(0, 6)}`)]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`no judge ACCEPT for head ${head.slice(0, 7)}`);
  });

  it("needs no judge when every file is on the exempt list", () => {
    expect(needsJudge(["scripts/clean.mjs", "docs/tech/stack.md", "tests/unit/cli-doc.test.ts"])).toBe(false);
  });

  it("needs a judge for a file next to an exempt one but not on the list", () => {
    expect(needsJudge(["scripts/db-migrate.mjs"])).toBe(true);
    expect(needsJudge(["docs/tech/gates.md"])).toBe(true);
    expect(needsJudge(["tests/unit/merge-gate.test.ts"])).toBe(true);
  });

  it("needs a judge for gate-enforcement and production scripts", () => {
    for (const file of [
      "scripts/check-policy.mjs",
      "scripts/merge-when-green.mjs",
      "scripts/merge-gate.json",
      "scripts/judge-post.mjs",
      "scripts/e2e-changed.mjs",
      "scripts/run-e2e.mjs",
      "scripts/d1-migrate-production.mjs",
      "scripts/lib/d1-migrations.mjs",
      "scripts/control-v3.mjs",
      "scripts/control-v3/cli.mjs",
      ".github/workflows/check.yml",
    ]) {
      expect(needsJudge([file])).toBe(true);
    }
  });

  it("no exempt file matches a never-exempt pattern", () => {
    const clashes = JUDGE_EXEMPT_FILES.filter((file) => JUDGE_NEVER_EXEMPT.some((pattern) => pattern.test(file)));
    expect(clashes).toEqual([]);
  });

  it("every exempt file exists on disk", () => {
    const missing = JUDGE_EXEMPT_FILES.filter((file) => !existsSync(path.join(root, file)));
    expect(missing).toEqual([]);
  });

  it("needs a judge for a rename out of product code", () => {
    expect(needsJudge(["scripts/foo.ts", "src/modules/sales/orders.ts"])).toBe(true);
  });

  it("needs a judge when product code changes", () => {
    expect(needsJudge(["scripts/e2e-changed.mjs", "src/modules/sales/service/orders.ts"])).toBe(true);
  });

  it("needs a judge when business docs change", () => {
    expect(needsJudge(["scripts/check-docs.mjs", "docs/business/money.md"])).toBe(true);
  });

  it("needs a judge when e2e specs change", () => {
    expect(needsJudge(["tests/e2e/sales.spec.ts"])).toBe(true);
  });

  it("needs a judge when the file list is empty", () => {
    expect(needsJudge([])).toBe(true);
  });

  it("allows a success status by the judge login on the head", () => {
    const result = judgeByStatus([status(5, "success")]);
    expect(result.allowed).toBe(true);
    expect(result.lines).toContain(`  ok    judge ACCEPT by ${judgeLogin} for head ${head.slice(0, 7)}`);
  });

  it("a status by another login is ignored", () => {
    const result = judgeByStatus([status(5, "success", owner), status(6, "success", "someone-else")]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`no judge status by ${judgeLogin} on head ${head.slice(0, 7)}`);
  });

  it("a status for another commit is ignored", () => {
    const result = judgeByStatus([status(5, "success", judgeLogin, "b".repeat(40))]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`no judge status by ${judgeLogin} on head ${head.slice(0, 7)}`);
  });

  it("a status in another context is ignored", () => {
    const result = judgeByStatus([status(5, "success", judgeLogin, head, "ci/other")]);
    expect(result.allowed).toBe(false);
  });

  it("a REJECT status blocks", () => {
    const result = judgeByStatus([status(5, "success"), status(9, "failure")]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`judge status by ${judgeLogin} is failure on head ${head.slice(0, 7)}`);
  });

  it("a newer ACCEPT status clears an older REJECT", () => {
    expect(judgeByStatus([status(9, "success"), status(5, "failure")]).allowed).toBe(true);
  });

  it("refuses a judge login that is the pr author", () => {
    const result = judgeByStatus([status(5, "success")], judgeLogin.toUpperCase());
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("is the pr author");
  });

  it("an env judge login cannot override the configured one", () => {
    expect(resolveJudgeLogin({ configured: judgeLogin, env: owner }).error).toContain("differs");
    expect(resolveJudgeLogin({ configured: judgeLogin, env: undefined }).login).toBe(judgeLogin);
    expect(resolveJudgeLogin({ configured: "", env: judgeLogin }).login).toBe(judgeLogin);
    expect(resolveJudgeLogin({ configured: "", env: "" }).login).toBeNull();
  });

  it("judge:post maps ACCEPT to success and REJECT to failure on the judge context", () => {
    expect(judgeStatus({ verdict: "ACCEPT", headSha: head, reason: "" })).toEqual({
      state: "success",
      context: "judge",
      description: `VERDICT: ACCEPT ${head}`,
    });
    expect(judgeStatus({ verdict: "REJECT", headSha: head, reason: "x" }).state).toBe("failure");
  });

  it("judge:post refuses a verdict other than ACCEPT or REJECT", () => {
    expect(parseJudgeArgs(["--pr", "3", "--verdict", "ESCALATE"]).error).toBe("--verdict ACCEPT|REJECT is required");
    expect(parseJudgeArgs(["--pr", "x", "--verdict", "ACCEPT"]).error).toBe("--pr <n> is required");
    expect(parseJudgeArgs(["--pr", "3", "--verdict", "ACCEPT"]).args?.verdict).toBe("ACCEPT");
  });
});
