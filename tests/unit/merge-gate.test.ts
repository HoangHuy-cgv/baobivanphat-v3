import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { judgeStatus, parseJudgeArgs } from "../../scripts/judge-post.mjs";
import {
  decide,
  decideJudgeStatus,
  GATE_PATHS,
  needsHuman,
  NO_HUMAN_FILES,
  requiredJobs,
  requiredJobsFromDisk,
  resolveJudgeLogin,
  type CheckRun,
  type CommitStatus,
} from "../../scripts/merge-when-green.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const required = ["check", "browser"];
const head = "a".repeat(40);
const owner = "HoangHuy-cgv";
const judgeLogin = "vanphat-judge";

function greenRuns(): CheckRun[] {
  return [
    { id: 11, name: "browser", status: "completed", conclusion: "success" },
    { id: 12, name: "check", status: "completed", conclusion: "success" },
  ];
}

function verdict(runs: CheckRun[], currentHeadSha = head) {
  return decide({ required, runs, headSha: head, currentHeadSha });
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

  it("derives the required list from the real check.yml and pr-body.yml", () => {
    expect(requiredJobsFromDisk(root)).toEqual([
      "check",
      "browser (1, 3)",
      "browser (2, 3)",
      "browser (3, 3)",
      "merge-e2e",
      "pr-body",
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

  it("needs no human when every file is on the no-human list", () => {
    expect(needsHuman(["scripts/clean.mjs", "docs/tech/stack.md", "tests/unit/cli-doc.test.ts"])).toBe(false);
  });

  it("needs a human for a gate file next to an ordinary one", () => {
    expect(needsHuman(["scripts/db-migrate.mjs"])).toBe(true);
    expect(needsHuman(["docs/tech/gates.md"])).toBe(true);
    expect(needsHuman(["tests/unit/merge-gate.test.ts"])).toBe(true);
  });

  it("needs a human for gate-enforcement and production scripts", () => {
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
      expect(needsHuman([file])).toBe(true);
    }
  });

  it("no no-human file matches a gate path", () => {
    const clashes = NO_HUMAN_FILES.filter((file) => GATE_PATHS.some((pattern) => pattern.test(file)));
    expect(clashes).toEqual([]);
  });

  it("every no-human file exists on disk", () => {
    const missing = NO_HUMAN_FILES.filter((file) => !existsSync(path.join(root, file)));
    expect(missing).toEqual([]);
  });

  it("needs a human for a rename out of product code", () => {
    expect(needsHuman(["scripts/foo.ts", "src/modules/sales/orders.ts"])).toBe(true);
  });

  it("needs no human for product code with its unit test", () => {
    expect(
      needsHuman([
        "src/modules/sales/service/orders.ts",
        "tests/unit/orders.test.ts",
        "docs/business/money.md",
      ]),
    ).toBe(false);
  });

  it("needs no human when only e2e specs change", () => {
    expect(needsHuman(["tests/e2e/sales.spec.ts"])).toBe(false);
  });

  it("needs a human when a gate script changes beside product code", () => {
    expect(needsHuman(["scripts/e2e-changed.mjs", "src/modules/sales/service/orders.ts"])).toBe(true);
  });

  it("needs a human for a migration or a root build config", () => {
    expect(needsHuman(["drizzle/0019_purchase.sql"])).toBe(true);
    expect(needsHuman(["package.json"])).toBe(true);
  });

  it("needs a human when the file list is empty", () => {
    expect(needsHuman([])).toBe(true);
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

  it("refuses when no judge login is configured", () => {
    expect(resolveJudgeLogin({ configured: judgeLogin }).login).toBe(judgeLogin);
    expect(resolveJudgeLogin({ configured: "" }).error).toContain("no judge login is configured");
    expect(resolveJudgeLogin({ configured: "  " }).error).toContain("no judge login is configured");
    expect(resolveJudgeLogin({ configured: undefined }).login).toBeNull();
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
