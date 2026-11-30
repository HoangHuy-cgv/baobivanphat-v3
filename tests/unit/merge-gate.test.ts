import { describe, expect, it } from "vitest";

import { latestConclusions } from "../../scripts/merge-gate.mjs";

function run(name: string, conclusion: string | null, startedAt: string, id = 1) {
  return { name, conclusion, started_at: startedAt, id };
}

describe("merge gate check aggregation", () => {
  it("reads a failure followed by a later success on the same head as success", () => {
    const checks = latestConclusions([
      run("check", "success", "2026-11-30T06:38:31Z", 1),
      run("evidence", "failure", "2026-11-30T06:38:31Z", 2),
      run("evidence", "success", "2026-11-30T06:39:45Z", 3),
    ]);

    expect(checks).toEqual({ check: "success", evidence: "success" });
  });

  it("reads a success followed by a later failure on the same head as failure", () => {
    const checks = latestConclusions([
      run("check", "success", "2026-11-30T06:38:31Z", 1),
      run("evidence", "success", "2026-11-30T06:38:31Z", 2),
      run("evidence", "failure", "2026-11-30T06:39:45Z", 3),
    ]);

    expect(checks).toEqual({ check: "success", evidence: "failure" });
  });

  it("keeps each browser shard as its own vote", () => {
    const checks = latestConclusions([
      run("browser (1, 3)", "success", "2026-11-30T06:38:44Z", 1),
      run("browser (2, 3)", "failure", "2026-11-30T06:38:44Z", 2),
      run("browser (2, 3)", "success", "2026-11-30T06:45:00Z", 3),
      run("browser (3, 3)", "success", "2026-11-30T06:38:44Z", 4),
    ]);

    expect(checks).toEqual({
      check: "skipped",
      evidence: "skipped",
      "browser (1, 3)": "success",
      "browser (2, 3)": "success",
      "browser (3, 3)": "success",
    });
  });

  it("does not let a later skipped or cancelled run erase an earlier failure", () => {
    const checks = latestConclusions([
      run("evidence", "failure", "2026-11-30T06:38:31Z", 1),
      run("evidence", "skipped", "2026-11-30T06:45:00Z", 2),
      run("evidence", "cancelled", "2026-11-30T06:50:00Z", 3),
    ]);

    expect(checks.evidence).toBe("failure");
  });

  it("takes the newest run when two share a started_at", () => {
    const checks = latestConclusions([
      run("evidence", "failure", "2026-11-30T06:38:31Z", 10),
      run("evidence", "success", "2026-11-30T06:38:31Z", 11),
    ]);

    expect(checks.evidence).toBe("success");
  });

  it("treats a name with only skipped runs as skipped, not success", () => {
    const checks = latestConclusions([
      run("check", "skipped", "2026-11-30T06:38:31Z", 1),
      run("evidence", "success", "2026-11-30T06:38:32Z", 2),
    ]);

    expect(checks.check).toBe("skipped");
  });
});
