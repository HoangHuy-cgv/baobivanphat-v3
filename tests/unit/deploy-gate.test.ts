import { describe, expect, it } from "vitest";

import {
  browserShardFailures,
  namedCheckFailures,
  REQUIRED_GATE_CHECKS,
} from "../../scripts/cloudflare/deploy-gate.mjs";

const run = (
  name: string,
  conclusion: string,
  started_at = "2026-12-02T16:25:00Z",
) => ({
  name,
  conclusion,
  started_at,
});

const greenHead = () => [
  run("scope", "success"),
  run("check", "success"),
  run("evidence", "success"),
  run("browser_gate", "success"),
  run("browser (1, 3)", "success"),
  run("browser (2, 3)", "success"),
  run("browser (3, 3)", "success"),
];

describe("REQUIRED_GATE_CHECKS", () => {
  it("names the real check.yml jobs, not the removed ui_review", () => {
    expect(REQUIRED_GATE_CHECKS).toEqual([
      "scope",
      "check",
      "browser_gate",
      "evidence",
    ]);
  });
});

describe("namedCheckFailures", () => {
  it("passes a green PR head (mirrors PR #314 head c7b3a07)", () => {
    expect(namedCheckFailures(greenHead())).toEqual([]);
  });

  it("fails when evidence is missing", () => {
    const runs = greenHead().filter((entry) => entry.name !== "evidence");
    expect(namedCheckFailures(runs)).toEqual(["evidence"]);
  });

  it("fails when evidence failed", () => {
    const runs = greenHead().map((entry) =>
      entry.name === "evidence" ? run("evidence", "failure") : entry,
    );
    expect(namedCheckFailures(runs)).toEqual(["evidence"]);
  });

  it("fails when browser_gate is missing", () => {
    const runs = greenHead().filter((entry) => entry.name !== "browser_gate");
    expect(namedCheckFailures(runs)).toEqual(["browser_gate"]);
  });

  it("fails when check is skipped instead of success", () => {
    const runs = greenHead().map((entry) =>
      entry.name === "check" ? run("check", "skipped") : entry,
    );
    expect(namedCheckFailures(runs)).toEqual(["check"]);
  });

  it("fails when scope failed", () => {
    const runs = greenHead().map((entry) =>
      entry.name === "scope" ? run("scope", "failure") : entry,
    );
    expect(namedCheckFailures(runs)).toEqual(["scope"]);
  });
});

describe("browserShardFailures", () => {
  it("passes complete green shards", () => {
    expect(browserShardFailures(greenHead())).toEqual([]);
  });

  it("fails when no shard ran", () => {
    const runs = greenHead().filter(
      (entry) => !entry.name.startsWith("browser ("),
    );
    expect(browserShardFailures(runs)).toEqual(["browser"]);
  });

  it("fails when a shard is missing", () => {
    const runs = greenHead().filter((entry) => entry.name !== "browser (3, 3)");
    expect(browserShardFailures(runs)).toEqual(["browser"]);
  });

  it("fails when a shard failed", () => {
    const runs = greenHead().map((entry) =>
      entry.name === "browser (2, 3)"
        ? run("browser (2, 3)", "failure")
        : entry,
    );
    expect(browserShardFailures(runs)).toEqual(["browser"]);
  });

  it("reads the newest run when a shard re-ran", () => {
    const runs = [
      ...greenHead(),
      run("browser (2, 3)", "failure", "2026-12-02T16:20:00Z"),
    ];
    expect(browserShardFailures(runs)).toEqual([]);
  });

  it("fails when the newest re-run failed", () => {
    const runs = greenHead().map((entry) =>
      entry.name === "browser (2, 3)"
        ? run("browser (2, 3)", "failure", "2026-12-02T16:30:00Z")
        : entry,
    );
    expect(browserShardFailures(runs)).toEqual(["browser"]);
  });

  it("accepts a single-shard browser run", () => {
    expect(browserShardFailures([run("browser", "success")])).toEqual([]);
  });
});
