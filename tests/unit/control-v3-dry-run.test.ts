import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const script = path.join(root, "scripts/control-v3.mjs");

function dryRun(args: string[]) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "control-v3-harness-"));
  const run = spawnSync(
    process.execPath,
    [script, ...args, "--out", dir, "--dry-run"],
    {
      encoding: "utf8",
      timeout: 60000,
    },
  );
  expect(run.status).toBe(0);
  const json = JSON.parse(run.stdout);
  expect(json.dryRun).toBe(true);
  expect(readdirSync(dir)).toEqual([]);
  return { status: run.status, json, dir };
}

describe("control-v3 harness self-test (no server, no browser)", () => {
  it("plans open without launching anything", () => {
    const { json } = dryRun(["open", "/sales"]);
    expect(json.url).toContain("/sales");
  });

  it("plans snapshot with actions and expectations", () => {
    const { json } = dryRun([
      "snapshot",
      "/sales",
      "--click",
      "sales-create-open",
      "--before",
      "--expect-screen",
      "Đơn hàng",
    ]);
    expect(json.steps).toContain("capture before-click screenshot");
    expect(json.expect.screen).toBe("Đơn hàng");
  });

  it("plans console and network-log", () => {
    expect(dryRun(["console", "/sales"]).json.steps.length).toBeGreaterThan(0);
    expect(dryRun(["network-log", "/sales"]).json.steps.length).toBeGreaterThan(
      0,
    );
  });

  it("plans maintain, labels, measure, and session", () => {
    expect(dryRun(["maintain"]).json.discovery).toContain("sidebar");
    expect(dryRun(["labels"]).json.steps.length).toBeGreaterThan(0);
    const measured = dryRun(["measure"]).json;
    expect(measured.repetitions).toBeGreaterThanOrEqual(20);
    expect(dryRun(["session"]).json.steps.length).toBeGreaterThan(0);
  });

  it("carries --simulate-mismatch through the labels dry-run plan", () => {
    const run = spawnSync(
      process.execPath,
      [script, "labels", "--simulate-mismatch", "/sales", "--dry-run"],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(0);
    expect(JSON.parse(run.stdout).dryRun).toBe(true);
  });
});
