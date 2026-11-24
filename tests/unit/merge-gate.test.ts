import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  decide,
  MAIN_FIX_LABEL,
  mainFixLabeled,
  requiredJobs,
  requiredJobsFromDisk,
  requiredJobsFromTexts,
  type CheckRun,
} from "../../scripts/merge-when-green.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const required = ["check", "browser"];
const head = "a".repeat(40);

function greenRuns(): CheckRun[] {
  return [
    { id: 11, name: "browser", status: "completed", conclusion: "success" },
    { id: 12, name: "check", status: "completed", conclusion: "success" },
  ];
}

function verdict(runs: CheckRun[], currentHeadSha = head) {
  return decide({ required, runs, headSha: head, currentHeadSha });
}

describe("merge gate", () => {
  it("allows a merge when every required job passed", () => {
    const result = verdict(greenRuns());
    expect(result.allowed).toBe(true);
    expect(result.reason).toBeNull();
  });

  it("recognizes the main-fix label from the PR payload", () => {
    expect(mainFixLabeled({ labels: [{ name: MAIN_FIX_LABEL }] })).toBe(true);
    expect(mainFixLabeled({ labels: [MAIN_FIX_LABEL] })).toBe(true);
    expect(mainFixLabeled({ labels: [{ name: "other" }] })).toBe(false);
    expect(mainFixLabeled({})).toBe(false);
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
      "browser (1, 2)",
      "browser (2, 2)",
      "merge-e2e",
      "pr-body",
    ]);
  });

  it("drops a conditional job from a workflow text", () => {
    const workflow = ["jobs:", "  check:", "  tla:", "    if: github.event_name == 'push'"].join("\n");
    expect(requiredJobsFromTexts([workflow])).toEqual(["check"]);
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
});
