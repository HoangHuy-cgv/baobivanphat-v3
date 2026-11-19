import { describe, expect, it } from "vitest";

import { proven } from "../../scripts/e2e-proven.mjs";

const sha = "m".repeat(40);
const headSha = "h".repeat(40);
const required = ["check", "browser", "pr-body"];
const pulls = [{ number: 7, merged_at: "2026-11-19T00:00:00Z", merge_commit_sha: sha, head: { sha: headSha } }];
const green = required.map((name, index) => ({ id: index + 1, name, status: "completed", conclusion: "success" }));
const base = { sha, pulls, mergedTree: "t1", headTree: "t1", checkRuns: green, required };

describe("e2e-proven", () => {
  it("skips the suite when the merge tree equals a green PR head", () => {
    expect(proven(base).proven).toBe(true);
  });

  it("runs the suite when the tree differs from the PR head", () => {
    expect(proven({ ...base, headTree: "t2" }).proven).toBe(false);
  });

  it("runs the suite when the PR is not merged or merged at another commit", () => {
    expect(proven({ ...base, pulls: [{ ...pulls[0], merged_at: null }] }).proven).toBe(false);
    expect(proven({ ...base, pulls: [{ ...pulls[0], merge_commit_sha: "x".repeat(40) }] }).proven).toBe(false);
    expect(proven({ ...base, pulls: null }).proven).toBe(false);
  });

  it("runs the suite when a required job did not pass on the PR head", () => {
    const runs = green.map((run) => (run.name === "browser" ? { ...run, conclusion: "skipped" } : run));
    expect(proven({ ...base, checkRuns: runs }).proven).toBe(false);
    expect(proven({ ...base, checkRuns: green.filter((run) => run.name !== "pr-body") }).proven).toBe(false);
  });

  it("runs the suite when a tree is unknown", () => {
    expect(proven({ ...base, mergedTree: undefined }).proven).toBe(false);
  });
});
