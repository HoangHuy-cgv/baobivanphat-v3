import { execFile } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, describe, expect, it } from "vitest";

import { deliveryIdFor, shouldSend } from "../../scripts/notify-openbot.mjs";

const SCRIPT = fileURLToPath(new URL("../../scripts/notify-openbot.mjs", import.meta.url));
const SECRET = "test-secret";

type Received = {
  body: string;
  deliveryId: string;
  signature: string;
  status: number;
};

type Receiver = {
  url: string;
  received: Received[];
  acceptedIds: Set<string>;
  close: () => Promise<void>;
};

async function receiver(secret: string): Promise<Receiver> {
  const received: Received[] = [];
  const acceptedIds = new Set<string>();
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      const timestamp = String(request.headers["x-openbot-timestamp"] ?? "");
      const deliveryId = String(request.headers["x-openbot-delivery-id"] ?? "");
      const signature = String(request.headers["x-openbot-signature"] ?? "");
      const expected = `sha256=${createHmac("sha256", secret)
        .update(`${timestamp}.${deliveryId}.${body}`)
        .digest("hex")}`;

      let status: number;
      if (signature !== expected) {
        status = 401;
      } else if (acceptedIds.has(deliveryId)) {
        status = 200;
      } else {
        acceptedIds.add(deliveryId);
        status = 202;
      }

      received.push({ body, deliveryId, signature, status });
      response.writeHead(status, { "content-type": "text/plain" });
      response.end(String(status));
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${port}/openbot/check-failed`,
    received,
    acceptedIds,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}

function changedWorkflowRun(
  overrides: { conclusion?: string; event?: string; id?: number; fork?: boolean; pullRequests?: unknown[] } = {},
) {
  return {
    action: "completed",
    repository: { full_name: "HoangHuy-cgv/baobivanphat-v3" },
    workflow_run: {
      id: overrides.id ?? 9012,
      name: "check",
      event: overrides.event ?? "pull_request",
      status: "completed",
      conclusion: overrides.conclusion ?? "failure",
      run_attempt: 1,
      head_branch: "ci/failure-webhook",
      head_sha: "c".repeat(40),
      html_url: "https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/9012",
      head_repository: { full_name: "HoangHuy-cgv/baobivanphat-v3", fork: overrides.fork ?? false },
      pull_requests: overrides.pullRequests ?? [{ number: 268 }],
    },
  };
}

const runs: string[] = [];

afterEach(() => {
  for (const directory of runs.splice(0)) rmSync(directory, { recursive: true, force: true });
});

function runNotifier(
  event: unknown,
  env: Record<string, string>,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const directory = mkdtempSync(path.join(tmpdir(), "notify-openbot-"));
  runs.push(directory);
  const eventPath = path.join(directory, "event.json");
  writeFileSync(eventPath, JSON.stringify(event));

  const base = { ...process.env };
  for (const name of Object.keys(base)) {
    if (name.startsWith("OPENBOT_")) delete base[name];
  }

  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [SCRIPT],
      {
        env: {
          ...base,
          GITHUB_EVENT_NAME: "workflow_run",
          GITHUB_EVENT_PATH: eventPath,
          OPENBOT_WEBHOOK_SECRET: SECRET,
          OPENBOT_NOTIFY_ATTEMPTS: "1",
          ...env,
        },
      },
      (error, stdout, stderr) => {
        const code =
          error === null ? 0 : typeof error.code === "number" ? error.code : 1;
        resolve({ code, stdout, stderr });
      },
    );
  });
}

function only(received: Received[], index: number): Received {
  const entry = received[index];
  if (entry === undefined) throw new Error(`delivery ${index} was not received`);
  return entry;
}

describe("ci failure webhook", () => {
  it("delivers a signed failure for an open pull request exactly once", async () => {
    const target = await receiver(SECRET);
    try {
      const event = changedWorkflowRun();
      const first = await runNotifier(event, {
        OPENBOT_CHECK_FAILED_URL: target.url,
        OPENBOT_CI_PR_STATE: "open",
        OPENBOT_CI_PR_NUMBER: "268",
      });

      expect(first.code).toBe(0);
      expect(target.received).toHaveLength(1);
      expect(only(target.received, 0)).toMatchObject({ status: 202 });
      expect(only(target.received, 0).deliveryId).toBe(deliveryIdFor("workflow_run", event));

      const payload = JSON.parse(only(target.received, 0).body) as {
        type: string;
        data: { name: string; conclusion: string; number: number; run_id: number; url: string };
      };
      expect(payload.type).toBe("github.workflow_run");
      expect(payload.data).toMatchObject({
        name: "check",
        conclusion: "failure",
        number: 268,
        run_id: 9012,
        url: "https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/9012",
      });

      const second = await runNotifier(event, {
        OPENBOT_CHECK_FAILED_URL: target.url,
        OPENBOT_CI_PR_STATE: "open",
        OPENBOT_CI_PR_NUMBER: "268",
      });

      expect(second.code).toBe(0);
      expect(target.received).toHaveLength(2);
      expect(only(target.received, 1)).toMatchObject({ status: 200 });
      expect(target.acceptedIds.size).toBe(1);
      expect(only(target.received, 0).deliveryId).toBe(only(target.received, 1).deliveryId);
    } finally {
      await target.close();
    }
  });

  it("gives each failed run its own delivery id", async () => {
    expect(deliveryIdFor("workflow_run", changedWorkflowRun({ id: 1 }))).not.toBe(
      deliveryIdFor("workflow_run", changedWorkflowRun({ id: 2 })),
    );
  });

  it("sends nothing when the pull request is closed or merged", async () => {
    const target = await receiver(SECRET);
    try {
      const result = await runNotifier(changedWorkflowRun(), {
        OPENBOT_CHECK_FAILED_URL: target.url,
        OPENBOT_CI_PR_STATE: "closed",
        OPENBOT_CI_PR_NUMBER: "268",
      });

      expect(result.code).toBe(0);
      expect(target.received).toHaveLength(0);
      expect(result.stdout).toContain("pull request state closed; skipping");
    } finally {
      await target.close();
    }
  });

  it("sends nothing when the run did not fail", async () => {
    const target = await receiver(SECRET);
    try {
      const result = await runNotifier(changedWorkflowRun({ conclusion: "success" }), {
        OPENBOT_CHECK_FAILED_URL: target.url,
        OPENBOT_CI_PR_STATE: "open",
        OPENBOT_CI_PR_NUMBER: "268",
      });

      expect(result.code).toBe(0);
      expect(target.received).toHaveLength(0);
      expect(result.stdout).toContain("workflow run conclusion success; skipping");
    } finally {
      await target.close();
    }
  });

  it("skips a fork's refused run and a run that is not about a pull request", async () => {
    expect(
      shouldSend("workflow_run", changedWorkflowRun({ fork: true }), {
        pullRequestState: "open",
        log: () => {},
      }),
    ).toBe(false);
    expect(
      shouldSend("workflow_run", changedWorkflowRun({ event: "push" }), {
        pullRequestState: "open",
        log: () => {},
      }),
    ).toBe(false);
    expect(
      shouldSend("workflow_run", changedWorkflowRun(), {
        pullRequestState: "open",
        log: () => {},
      }),
    ).toBe(true);
  });

  it("names the pull request the workflow resolved when the event array is empty", async () => {
    const target = await receiver(SECRET);
    try {
      const result = await runNotifier(changedWorkflowRun({ pullRequests: [] }), {
        OPENBOT_CHECK_FAILED_URL: target.url,
        OPENBOT_CI_PR_STATE: "open",
        OPENBOT_CI_PR_NUMBER: "268",
      });

      expect(result.code).toBe(0);
      expect(target.received).toHaveLength(1);
      const payload = JSON.parse(only(target.received, 0).body) as { data: { number: number } };
      expect(payload.data.number).toBe(268);
    } finally {
      await target.close();
    }
  });
});
