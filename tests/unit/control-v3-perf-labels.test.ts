import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { parseArgs } from "../../scripts/control-v3/cli.mjs";
import {
  LABEL_WORDING_NOTE,
  WCAG_NAVIGATION,
  compareEntry,
  normalizeLabel,
} from "../../scripts/control-v3/labels.mjs";
import {
  ATTENTION_LIMIT_MS,
  INP_GOOD_MS,
  INP_NEEDS_IMPROVEMENT_MS,
  MIN_REPETITIONS,
  PROGRESS_LIMIT_MS,
  checkLimits,
  inpBand,
  percentile,
  summarize,
} from "../../scripts/control-v3/perf.mjs";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const scriptPath = path.join(root, "scripts/control-v3.mjs");

function tempDir(): string {
  return mkdtempSync(path.join(os.tmpdir(), "control-v3-perf-labels-"));
}

describe("latency math", () => {
  it("takes the nearest rank for p50 and p75", () => {
    expect(percentile([3, 1, 2], 50)).toBe(2);
    expect(percentile([3, 1, 2], 75)).toBe(3);
    expect(percentile([10, 20, 30, 40], 50)).toBe(20);
  });

  it("summarizes twenty samples", () => {
    const samples = Array.from({ length: 20 }, (_, index) => (index + 1) * 10);
    expect(summarize(samples)).toEqual({
      n: 20,
      min: 10,
      p50: 100,
      p75: 150,
      max: 200,
    });
  });

  it("rejects an empty sample list", () => {
    expect(() => summarize([])).toThrow();
    expect(() => percentile([], 75)).toThrow();
  });

  it("bands p75 against the published INP bars", () => {
    expect(INP_GOOD_MS).toBe(200);
    expect(INP_NEEDS_IMPROVEMENT_MS).toBe(500);
    expect(inpBand(200)).toBe("good");
    expect(inpBand(201)).toBe("needs-improvement");
    expect(inpBand(500)).toBe("needs-improvement");
    expect(inpBand(501)).toBe("poor");
  });

  it("counts only the ten-second breaches as hard failures", () => {
    expect(PROGRESS_LIMIT_MS).toBe(1000);
    expect(ATTENTION_LIMIT_MS).toBe(10000);
    expect(checkLimits([100, 9000])).toEqual({ overAttention: 0 });
    expect(checkLimits([100, 10001])).toEqual({ overAttention: 1 });
  });

  it("keeps the twenty-repetition floor", () => {
    expect(MIN_REPETITIONS).toBe(20);
  });
});

describe("sidebar label comparison", () => {
  it("matches a declared label to the landed screen", () => {
    const result = compareEntry({
      route: "/sales",
      declared: "Đơn hàng",
      screen: "Đơn hàng",
      screenSource: "nav",
      heading: "",
    });
    expect(result.match).toBe(true);
  });

  it("falls back to the landed heading", () => {
    const result = compareEntry({
      route: "/production",
      declared: "Sản xuất",
      screen: "Bảng sản xuất",
      screenSource: "heading",
      heading: "Sản xuất",
    });
    expect(result.match).toBe(true);
  });

  it("ignores case and stray whitespace", () => {
    expect(normalizeLabel("  Đơn   Hàng ")).toBe(normalizeLabel("đơn hàng"));
  });

  it("fails when the label lands on another screen", () => {
    const result = compareEntry({
      route: "/sales",
      declared: "Đơn hàng",
      screen: "Sản xuất",
      screenSource: "nav",
      heading: "Sản xuất",
    });
    expect(result.match).toBe(false);
    expect(result.reason).toContain("Đơn hàng");
  });

  it("fails an empty declared label", () => {
    const result = compareEntry({
      route: "/sales",
      declared: "  ",
      screen: "Đơn hàng",
      screenSource: "nav",
      heading: "Đơn hàng",
    });
    expect(result.match).toBe(false);
  });

  it("covers the four normative WCAG criteria and keeps wording advice separate", () => {
    expect(
      WCAG_NAVIGATION.map((entry) => `${entry.id} ${entry.level}`),
    ).toEqual(["3.2.3 AA", "3.2.4 AA", "2.4.6 AA", "4.1.2 A"]);
    expect(LABEL_WORDING_NOTE).toContain("advisory only");
  });
});

describe("control-v3 labels and measure options", () => {
  it("parses the new flags", () => {
    const labels = parseArgs(
      ["--phone", "0901000003", "--simulate-mismatch", "/sales"],
      "labels",
    );
    expect(labels.options.simulateMismatch).toBe("/sales");
    const measure = parseArgs(
      [
        "--interactions",
        "sales-confirm,production-board",
        "--repetitions",
        "20",
      ],
      "measure",
    );
    expect(measure.options.interactions).toBe("sales-confirm,production-board");
    expect(measure.options.repetitions).toBe(20);
  });

  it("prints a dry-run plan for labels without a browser", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "labels", "--out", dir, "--dry-run"],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    const plan = JSON.parse(run.stdout);
    expect(plan.steps.length).toBeGreaterThan(0);
    expect(plan.wcag.map((entry: { id: string }) => entry.id)).toEqual([
      "3.2.3",
      "3.2.4",
      "2.4.6",
      "4.1.2",
    ]);
  });

  it("prints a dry-run plan for measure without a browser", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "measure", "--out", dir, "--dry-run"],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    const plan = JSON.parse(run.stdout);
    expect(plan.repetitions).toBe(20);
    expect(plan.interactions).toEqual(["sales-confirm", "production-board"]);
  });

  it("rejects fewer than twenty repetitions before launching a browser", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "measure", "--repetitions", "5", "--out", dir],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("--repetitions 20 or more");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("rejects an unknown interaction before launching a browser", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "measure", "--interactions", "checkout", "--out", dir],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("--interactions names checkout");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("rejects form verbs on the labels command", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "labels", "--click", "sales-create-open", "--out", dir],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(1);
    expect(readdirSync(dir)).toEqual([]);
  });
});
