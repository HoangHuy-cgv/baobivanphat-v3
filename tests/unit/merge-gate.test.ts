import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  decide,
  decideReviewApproval,
  GATE_PATHS,
  needsHuman,
  NO_HUMAN_FILES,
  requiredJobs,
  requiredJobsFromDisk,
  resolveReviewLogin,
  type CheckRun,
  type Review,
} from "../../scripts/merge-when-green.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
const required = ["check", "browser"];
const head = "a".repeat(40);
const owner = "HoangHuy-cgv";
const reviewLogin = "vanphat-reviewer";

function greenRuns(): CheckRun[] {
  return [
    { id: 11, name: "browser", status: "completed", conclusion: "success" },
    { id: 12, name: "check", status: "completed", conclusion: "success" },
  ];
}

function verdict(runs: CheckRun[], currentHeadSha = head) {
  return decide({ required, runs, headSha: head, currentHeadSha });
}

function review(id: number, state: string, login = reviewLogin, sha = head): Review {
  return { id, state, commit_id: sha, user: { login } };
}

function approve(reviews: Review[], authorLogin = owner) {
  return decideReviewApproval({ reviews, reviewLogin, authorLogin, headSha: head });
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
      "scripts/merge-when-green.d.mts",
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

  it("allows an approved review by the review login on the head", () => {
    const result = approve([review(5, "APPROVED")]);
    expect(result.allowed).toBe(true);
    expect(result.lines).toContain(`  ok    approval by ${reviewLogin} for head ${head.slice(0, 7)}`);
  });

  it("a review by another login is ignored", () => {
    const result = approve([review(5, "APPROVED", owner), review(6, "APPROVED", "someone-else")]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`no review by ${reviewLogin} on pr head ${head.slice(0, 7)}`);
  });

  it("a review for another commit is ignored", () => {
    const other = "b".repeat(40);
    const result = approve([review(5, "APPROVED", reviewLogin, other)]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`review by ${reviewLogin} is on ${other.slice(0, 7)}, not the head ${head.slice(0, 7)}`);
  });

  it("a changes-requested review blocks", () => {
    const result = approve([review(5, "APPROVED"), review(9, "CHANGES_REQUESTED")]);
    expect(result.allowed).toBe(false);
    expect(result.reason).toBe(`review by ${reviewLogin} is CHANGES_REQUESTED, not APPROVED`);
  });

  it("a newer approval clears an older changes request", () => {
    expect(approve([review(9, "APPROVED"), review(5, "CHANGES_REQUESTED")]).allowed).toBe(true);
  });

  it("a dismissed review does not approve", () => {
    expect(approve([review(5, "DISMISSED")]).allowed).toBe(false);
  });

  it("refuses a review login that is the pr author", () => {
    const result = approve([review(5, "APPROVED")], reviewLogin.toUpperCase());
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("is the pr author");
  });

  it("refuses when no review login is configured", () => {
    expect(resolveReviewLogin({ configured: reviewLogin }).login).toBe(reviewLogin);
    expect(resolveReviewLogin({ configured: "" }).error).toContain("no review login is configured");
    expect(resolveReviewLogin({ configured: "  " }).error).toContain("no review login is configured");
    expect(resolveReviewLogin({ configured: undefined }).login).toBeNull();
  });
});
