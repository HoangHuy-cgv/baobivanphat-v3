import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { decide, decideVerdict, JUDGE_LOGINS, needsJudge, requiredJobs, requiredJobsFromDisk, type CheckRun, type IssueComment } from "../../scripts/merge-when-green.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const required = ["check", "browser"];
const head = "a".repeat(40);
const owner = "HoangHuy-cgv";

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

  it("pins the judge bot login", () => {
    expect(JUDGE_LOGINS).toContain("hoanghuyacc1");
  });

  it("accepts an ACCEPT from the judge bot", () => {
    const result = judge([comment(1, `VERDICT: ACCEPT ${head}`, "hoanghuyacc1")]);
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
  });

  it("refuses a judge bot verdict for a stale head", () => {
    const result = judge([comment(1, `VERDICT: ACCEPT ${"b".repeat(40)}`, "hoanghuyacc1")]);
    expect(result.allowed).toBe(false);
  });

  it("lets a newer owner REJECT beat an older bot ACCEPT", () => {
    const result = judge([
      comment(2, `VERDICT: REJECT ${head}`, owner),
      comment(1, `VERDICT: ACCEPT ${head}`, "hoanghuyacc1"),
    ]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`judge verdict is REJECT for head ${head.slice(0, 7)}`);
  });

  it("needs no judge for a tooling-scripts-only change", () => {
    expect(needsJudge(["scripts/clean.mjs", "scripts/db-migrate.mjs"])).toBe(false);
  });

  it("needs no judge for unit tests and tech docs", () => {
    expect(needsJudge(["tests/unit/merge-gate.test.ts", "docs/tech/gates.md"])).toBe(false);
  });

  it("needs a judge for gate-enforcement scripts", () => {
    expect(needsJudge(["scripts/check-policy.mjs"])).toBe(true);
    expect(needsJudge(["scripts/merge-when-green.mjs"])).toBe(true);
    expect(needsJudge(["scripts/e2e-changed.mjs"])).toBe(true);
    expect(needsJudge(["scripts/run-e2e.mjs"])).toBe(true);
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
});
