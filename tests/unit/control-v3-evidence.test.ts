import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { resolveTarget, parseArgs } from "../../scripts/control-v3/cli.mjs";
import { evidenceStem } from "../../scripts/control-v3/evidence.mjs";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const scriptPath = path.join(root, "scripts/control-v3.mjs");
const at = new Date("2026-11-15T12:47:32.384Z");

function tempDir(): string {
  return mkdtempSync(path.join(os.tmpdir(), "control-v3-evidence-"));
}

function stemOf(names: string[]): string[] {
  return [...new Set(names.map((name) => name.replace(/\.[a-z]+$/, "")))];
}

function closedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address === null || typeof address === "string") {
        reject(new Error("no port was assigned"));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

describe("evidence stem", () => {
  it("names the screen's slug, the command, and the stamp", () => {
    const target = resolveTarget("/sales");
    expect(evidenceStem({ command: "console", slug: target.slug, at })).toBe(
      "sales-console-2026-11-15T12-47-32-384Z",
    );
  });

  it("carries the viewport only when one was asked for", () => {
    expect(
      evidenceStem({
        command: "snapshot",
        slug: "sales",
        viewport: "mobile",
        at,
      }),
    ).toBe("sales-snapshot-mobile-2026-11-15T12-47-32-384Z");
    expect(
      evidenceStem({ command: "snapshot", slug: "sales", viewport: null, at }),
    ).toBe("sales-snapshot-2026-11-15T12-47-32-384Z");
  });

  it("names a session's phone, sanitized", () => {
    expect(evidenceStem({ command: "session", phone: "0901000003", at })).toBe(
      "session-0901000003-2026-11-15T12-47-32-384Z",
    );
    expect(evidenceStem({ command: "session", phone: "+84 901 444", at })).toBe(
      "session--84-901-444-2026-11-15T12-47-32-384Z",
    );
  });

  it("stays the same for the same route", () => {
    const first = evidenceStem({
      command: "network-log",
      slug: resolveTarget("/sales").slug,
      at,
    });
    const second = evidenceStem({
      command: "network-log",
      slug: resolveTarget("sales").slug,
      at,
    });
    expect(first).toBe(second);
    expect(first).not.toContain("/");
  });
});

describe("control-v3 options", () => {
  it("parses expectation and before-click flags", () => {
    const { options } = parseArgs(
      [
        "/sales",
        "--click",
        "sales-create-open",
        "--before",
        "--expect-screen",
        "Đơn hàng",
        "--expect-heading",
        "Đơn hàng",
        "--expect-text",
        "Tạo đơn hàng",
        "--expect-no-text",
        "Không có quyền",
      ],
      "snapshot",
    );
    expect(options.click).toBe("sales-create-open");
    expect(options.before).toBe(true);
    expect(options.expectScreen).toBe("Đơn hàng");
    expect(options.expectHeading).toBe("Đơn hàng");
    expect(options.expectText).toEqual(["Tạo đơn hàng"]);
    expect(options.expectNoText).toEqual(["Không có quyền"]);
  });

  it("rejects --before without --click before launching a browser", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "snapshot", "/sales", "--before", "--out", dir],
      {
        encoding: "utf8",
        timeout: 60000,
      },
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("--before requires --click");
    expect(readdirSync(dir)).toEqual([]);
  });

  it("prints the expectation and before-click plan on --dry-run", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [
        scriptPath,
        "snapshot",
        "/sales",
        "--click",
        "sales-create-open",
        "--before",
        "--expect-screen",
        "Đơn hàng",
        "--out",
        dir,
        "--dry-run",
      ],
      { encoding: "utf8", timeout: 60000 },
    );
    expect(run.status).toBe(0);
    const planReport = JSON.parse(run.stdout);
    expect(planReport.expect).toEqual({
      screen: "Đơn hàng",
      heading: null,
      text: [],
      noText: [],
    });
    expect(planReport.steps).toContain("capture before-click screenshot");
  });
});

describe("evidence files", () => {
  it("writes json and the real exit code when the app is unreachable", async () => {
    const dir = tempDir();
    const port = await closedPort();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "console", "/sales", "--out", dir],
      {
        encoding: "utf8",
        timeout: 60000,
        env: { ...process.env, CONTROL_BASE_URL: `http://127.0.0.1:${port}` },
      },
    );

    const names = readdirSync(dir).sort();
    expect(names).toEqual([
      expect.stringMatching(/^sales-console-.+\.exit$/),
      expect.stringMatching(/^sales-console-.+\.json$/),
    ]);
    expect(stemOf(names)).toHaveLength(1);

    const stem = stemOf(names)[0] ?? "";
    expect(readFileSync(path.join(dir, `${stem}.exit`), "utf8")).toBe(
      `${run.status}\n`,
    );
    expect(run.status).toBe(1);

    const report = JSON.parse(
      readFileSync(path.join(dir, `${stem}.json`), "utf8"),
    );
    expect(report.route).toBe("/sales");
    expect(report.url).toBe(`http://127.0.0.1:${port}/sales`);
    expect(report.error).toContain("not reachable");
  });

  it("prints every path and writes nothing on --dry-run", () => {
    const dir = tempDir();
    const run = spawnSync(
      process.execPath,
      [scriptPath, "network-log", "/sales", "--out", dir, "--dry-run"],
      { encoding: "utf8", timeout: 60000 },
    );

    expect(run.status).toBe(0);
    expect(readdirSync(dir)).toEqual([]);
    const planReport = JSON.parse(run.stdout);
    expect(planReport.out).toBe(dir);
    expect(planReport.stem).toMatch(/^sales-network-log-/);
    expect(Object.keys(planReport.files).sort()).toEqual([
      "exit",
      "json",
      "png",
    ]);
    for (const file of Object.values(planReport.files) as string[]) {
      expect(file.startsWith(path.join(dir, planReport.stem))).toBe(true);
    }
  });
});
