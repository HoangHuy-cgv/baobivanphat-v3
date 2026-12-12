import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import {
  assertExpectations,
  reach,
} from "../../scripts/control-v3/browser.mjs";
import {
  ControlError,
  parseArgs,
  printHelp,
} from "../../scripts/control-v3/cli.mjs";
import {
  migrationFiles,
  schemaDrift,
} from "../../scripts/control-v3/schema.mjs";
import { ensureDevSeeded } from "../../scripts/lib/local-server.mjs";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const scriptPath = path.join(root, "scripts/control-v3.mjs");

const servers: http.Server[] = [];

async function runControl(
  args: string[],
): Promise<{ status: number; stdout: string; stderr: string }> {
  return await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.once("error", reject);
    child.once("close", (status) =>
      resolve({ status: status ?? 1, stdout, stderr }),
    );
  });
}
const tempDirs: string[] = [];

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop();
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

async function startMockServer(
  handler: (
    req: http.IncomingMessage,
    res: http.ServerResponse,
    body: string,
  ) => void,
): Promise<string> {
  const server = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () =>
      handler(req, res, Buffer.concat(chunks).toString("utf8")),
    );
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("mock server failed to bind");
  }
  return `http://127.0.0.1:${address.port}`;
}

describe("control-v3 isolated & allow-empty CLI options", () => {
  it("parses --isolated, --fresh, --allow-empty, and --base-url", () => {
    const isolated = parseArgs(
      ["/sales", "--isolated", "--allow-empty"],
      "snapshot",
    );
    expect(isolated.options.isolated).toBe(true);
    expect(isolated.options.fresh).toBe(false);
    expect(isolated.options.allowEmpty).toBe(true);

    const fresh = parseArgs(["--fresh"], "doctor");
    expect(fresh.options.isolated).toBe(true);
    expect(fresh.options.fresh).toBe(true);

    const targeted = parseArgs(
      ["/sales", "--base-url", "http://127.0.0.1:5190/"],
      "open",
    );
    expect(targeted.options.baseUrl).toBe("http://127.0.0.1:5190");
    expect(targeted.options.isolated).toBe(false);
  });

  it("rejects combining --isolated or --fresh with --base-url", () => {
    expect(() =>
      parseArgs(
        ["--isolated", "--base-url", "http://127.0.0.1:5175"],
        "doctor",
      ),
    ).toThrow(ControlError);
    expect(() =>
      parseArgs(["--fresh", "--base-url", "http://127.0.0.1:5175"], "doctor"),
    ).toThrow(ControlError);
  });

  it("rejects malformed --base-url values", () => {
    expect(() => parseArgs(["--base-url", "not-a-url"], "doctor")).toThrow(
      ControlError,
    );
    expect(() =>
      parseArgs(["--base-url", "ftp://127.0.0.1:5175"], "doctor"),
    ).toThrow(ControlError);
  });

  it("documents --isolated, --fresh, --allow-empty, and --base-url in help output", () => {
    let output = "";
    printHelp({ write: (chunk: string) => (output += chunk) });
    expect(output).toContain("--isolated");
    expect(output).toContain("--fresh");
    expect(output).toContain("--allow-empty");
    expect(output).toContain("--base-url");
  });
});

describe("empty-state guard", () => {
  const landed = {
    url: "http://127.0.0.1:5175/sales",
    screen: "Đơn hàng",
    screenSource: "nav",
    heading: "Đơn hàng",
    auth: "dev-session",
  };

  it("rejects Chưa có dữ liệu when allowEmpty is false and no interactive actions ran", () => {
    expect(() =>
      assertExpectations(
        landed,
        { allowEmpty: false, actions: [], click: null },
        "Đơn hàng\nChưa có dữ liệu",
      ),
    ).toThrow(/Chưa có dữ liệu/);
  });

  it("allows Chưa có dữ liệu when --allow-empty is enabled", () => {
    expect(() =>
      assertExpectations(
        landed,
        { allowEmpty: true, actions: [], click: null },
        "Đơn hàng\nChưa có dữ liệu",
      ),
    ).not.toThrow();
  });

  it("allows Chưa có dữ liệu when interactive actions ran", () => {
    expect(() =>
      assertExpectations(
        landed,
        {
          allowEmpty: false,
          actions: [{ type: "click", testid: "sales-create-open" }],
          click: "sales-create-open",
        },
        "Đơn hàng\nChưa có dữ liệu",
      ),
    ).not.toThrow();
    expect(() =>
      assertExpectations(
        landed,
        {
          allowEmpty: false,
          actions: [{ type: "fill", testid: "search", value: "abc" }],
          click: null,
        },
        "Đơn hàng\nChưa có dữ liệu",
      ),
    ).not.toThrow();
  });

  it("still rejects Không có quyền even when allowEmpty is true or actions ran", () => {
    expect(() =>
      assertExpectations(
        landed,
        {
          allowEmpty: true,
          actions: [{ type: "press", key: "Enter" }],
          click: null,
        },
        "Không có quyền\nChưa có dữ liệu",
      ),
    ).toThrow(/Không có quyền/);
  });
});

describe("reach under event-loop block", () => {
  it("stays reachable when the event loop is blocked right after each call starts", async () => {
    const baseUrl = await startMockServer((req, res) => {
      if (req.url === "/api/access/me") {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "unauthorized" }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    for (let attempt = 0; attempt < 10; attempt++) {
      const pending = reach(baseUrl);
      const until = Date.now() + 1200;
      while (Date.now() < until) {}
      await expect(pending).resolves.toEqual({
        reachable: true,
        status: 401,
      });
    }
  });
});

describe("schemaDrift and doctor seeded accuracy", () => {
  it("resolves the requested worktree database name in schemaDrift", async () => {
    const files = await migrationFiles();
    const baseUrl = await startMockServer((req, res) => {
      if (req.url === "/cdn-cgi/local/explorer/api/d1/database") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            result: [
              { name: "DB", uuid: "uuid-default" },
              { name: "DB_worktree_1", uuid: "uuid-worktree" },
            ],
          }),
        );
        return;
      }
      if (
        req.url === "/cdn-cgi/local/explorer/api/d1/database/uuid-worktree/raw"
      ) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            result: [
              { success: true, results: { rows: files.map((file) => [file]) } },
            ],
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const drift = await schemaDrift(baseUrl, "DB_worktree_1");
    expect(drift).toEqual({
      databaseId: "uuid-worktree",
      applied: files.length,
      pending: [],
    });
  });

  it("reports seeded: false and usable: false in doctor when default employee is missing", async () => {
    const files = await migrationFiles();
    const baseUrl = await startMockServer((req, res) => {
      if (req.url === "/api/access/me") {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "unauthorized" }));
        return;
      }
      if (req.url === "/cdn-cgi/local/explorer/api/d1/database") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ result: [{ name: "DB", uuid: "uuid-db" }] }));
        return;
      }
      if (req.url === "/cdn-cgi/local/explorer/api/d1/database/uuid-db/raw") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            result: [
              { success: true, results: { rows: files.map((file) => [file]) } },
            ],
          }),
        );
        return;
      }
      if (req.url === "/api/dev/session") {
        res.writeHead(409, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "dev_seed_missing" }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const run = await runControl(["doctor", "--base-url", baseUrl]);
    expect(run.status).toBe(1);
    const report = JSON.parse(run.stdout) as {
      seeded: boolean;
      usable: boolean;
      reachable: boolean;
      schema: { pending: string[] };
    };
    expect(report.reachable).toBe(true);
    expect(report.schema.pending).toEqual([]);
    expect(report.seeded).toBe(false);
    expect(report.usable).toBe(false);
  });

  it("reports seeded: true in doctor when default employee session succeeds", async () => {
    const files = await migrationFiles();
    const baseUrl = await startMockServer((req, res) => {
      if (req.url === "/api/access/me") {
        res.writeHead(401, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "unauthorized" }));
        return;
      }
      if (req.url === "/cdn-cgi/local/explorer/api/d1/database") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ result: [{ name: "DB", uuid: "uuid-db" }] }));
        return;
      }
      if (req.url === "/cdn-cgi/local/explorer/api/d1/database/uuid-db/raw") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            result: [
              { success: true, results: { rows: files.map((file) => [file]) } },
            ],
          }),
        );
        return;
      }
      if (req.url === "/api/dev/session") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const run = await runControl(["doctor", "--base-url", baseUrl]);
    const report = JSON.parse(run.stdout) as {
      seeded: boolean;
      usable: boolean;
      browser: { available: boolean };
    };
    expect(report.seeded).toBe(true);
    expect(report.usable).toBe(report.browser.available);
    expect(run.status).toBe(report.browser.available ? 0 : 1);
  });

  it("auto-seeds via /api/dev/seed using .dev.vars DEV_SEED_KEY when missing", async () => {
    const tempRoot = mkdtempSync(path.join(os.tmpdir(), "control-v3-seed-"));
    tempDirs.push(tempRoot);
    writeFileSync(
      path.join(tempRoot, ".dev.vars"),
      "DEV_SEED_KEY=secret-seed-key\n",
      "utf8",
    );

    let seeded = false;
    const baseUrl = await startMockServer((req, res) => {
      if (req.url === "/api/dev/session" && req.method === "POST") {
        if (!seeded) {
          res.writeHead(409, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "dev_seed_missing" }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }
      if (req.url === "/api/dev/seed" && req.method === "POST") {
        if (req.headers["x-seed-key"] !== "secret-seed-key") {
          res.writeHead(403, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "forbidden" }));
          return;
        }
        seeded = true;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ created: 5 }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const result = await ensureDevSeeded(baseUrl, { root: tempRoot, env: {} });
    expect(result).toEqual({ seeded: true, alreadySeeded: false });
    expect(seeded).toBe(true);
  });
});
