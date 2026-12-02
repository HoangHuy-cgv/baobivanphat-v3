import { afterEach, describe, expect, it } from "vitest";

import {
  deliver,
  deliveryIdFor,
  deliveryKeyFor,
  shouldSend,
  targetFor,
} from "../../scripts/notify-openbot.mjs";

const CHECK_RUN_NAME = "Workers Builds: baobivanphat-v3";

function failedCheckRun(overrides: { name?: string; conclusion?: string; id?: number } = {}) {
  return {
    action: "completed",
    repository: { full_name: "HoangHuy-cgv/baobivanphat-v3" },
    check_run: {
      id: overrides.id ?? 7701,
      name: overrides.name ?? CHECK_RUN_NAME,
      status: "completed",
      conclusion: overrides.conclusion ?? "failure",
      head_sha: "d".repeat(40),
      check_suite: { head_branch: "main" },
      html_url: "https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/7701",
      details_url: "https://dash.cloudflare.com/build/7701",
      output: { summary: "Build failed on step 3" },
    },
  };
}

const quiet = {
  sleep: async () => {},
  log: () => {},
  error: () => {},
  now: () => 1_700_000_000_000,
};

const saved = { ...process.env };

afterEach(() => {
  process.env = { ...saved };
});

describe("deploy check run guard", () => {
  it("sends a failed Workers Builds check run", () => {
    expect(shouldSend("check_run", failedCheckRun(), { log: () => {} })).toBe(true);
  });

  it("skips a successful run or another check name", () => {
    expect(shouldSend("check_run", failedCheckRun({ conclusion: "success" }), { log: () => {} })).toBe(
      false,
    );
    expect(shouldSend("check_run", failedCheckRun({ name: "check" }), { log: () => {} })).toBe(false);
  });
});

describe("deploy check run delivery key", () => {
  it("keys the delivery on the check run id", () => {
    expect(deliveryKeyFor("check_run", failedCheckRun())).toBe("deploy-failure:7701");
    expect(deliveryKeyFor("check_run", { check_run: {} })).toBe(null);
  });

  it("is deterministic per check run id", () => {
    expect(deliveryIdFor("check_run", failedCheckRun())).toBe(
      deliveryIdFor("check_run", failedCheckRun()),
    );
    expect(deliveryIdFor("check_run", failedCheckRun({ id: 7702 }))).not.toBe(
      deliveryIdFor("check_run", failedCheckRun()),
    );
  });
});

describe("deploy check run deliver", () => {
  it("sends github.check_run with the commit and the log links", async () => {
    const bodies: string[] = [];

    const result = await deliver({
      url: "https://openbot.test",
      secret: "secret",
      eventName: "check_run",
      event: failedCheckRun(),
      fetchImpl: async (_url: string, init: { body: string }) => {
        bodies.push(init.body);
        return { status: 202, text: async () => "HTTP 202" };
      },
      ...quiet,
    });

    expect(result).toMatchObject({ ok: true, attempts: 1, status: 202 });
    expect(bodies).toHaveLength(1);
    const payload = JSON.parse(bodies[0] as string) as {
      type: string;
      data: Record<string, unknown>;
    };
    expect(payload.type).toBe("github.check_run");
    expect(payload.data).toMatchObject({
      name: CHECK_RUN_NAME,
      conclusion: "failure",
      head_sha: "d".repeat(40),
      url: "https://github.com/HoangHuy-cgv/baobivanphat-v3/actions/runs/7701",
      details_url: "https://dash.cloudflare.com/build/7701",
      summary: "Build failed on step 3",
    });
  });
});

describe("deploy check run target", () => {
  it("prefers the deploy-failed routine URL", () => {
    process.env.OPENBOT_WEBHOOK_URL = "https://fallback";
    process.env.OPENBOT_CHECK_FAILED_URL = "https://check-failed";
    process.env.OPENBOT_DEPLOY_FAILED_URL = "https://deploy-failed";

    expect(targetFor("check_run").url).toBe("https://deploy-failed");
  });

  it("falls back through check-failed to the webhook when empty or unset", () => {
    process.env.OPENBOT_WEBHOOK_URL = "https://fallback";
    process.env.OPENBOT_CHECK_FAILED_URL = "https://check-failed";
    process.env.OPENBOT_DEPLOY_FAILED_URL = "";
    expect(targetFor("check_run").url).toBe("https://check-failed");

    delete process.env.OPENBOT_DEPLOY_FAILED_URL;
    delete process.env.OPENBOT_CHECK_FAILED_URL;
    expect(targetFor("check_run").url).toBe("https://fallback");
  });
});
