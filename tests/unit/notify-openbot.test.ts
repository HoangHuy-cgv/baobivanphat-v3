import { describe, expect, it } from "vitest";

import { deliver, deliveryIdFor } from "../../scripts/notify-openbot.mjs";

function checkRunEvent(overrides: Record<string, string> = {}) {
  return {
    action: "completed",
    repository: { full_name: "HoangHuy-cgv/baobivanphat-v3" },
    check_run: {
      name: "check",
      head_sha: "a".repeat(40),
      conclusion: "failure",
      ...overrides,
    },
  };
}

function response(status: number) {
  return { status, text: async () => `HTTP ${status}` };
}

const quiet = {
  sleep: async () => {},
  log: () => {},
  error: () => {},
  now: () => 1_700_000_000_000,
};

describe("notify-openbot delivery id", () => {
  it("keeps the same id when the same check_run is delivered twice", () => {
    expect(deliveryIdFor("check_run", checkRunEvent())).toBe(
      deliveryIdFor("check_run", checkRunEvent()),
    );
  });

  it("uses a different id for a different conclusion, head_sha or check name", () => {
    const base = deliveryIdFor("check_run", checkRunEvent());

    expect(deliveryIdFor("check_run", checkRunEvent({ conclusion: "timed_out" }))).not.toBe(base);
    expect(deliveryIdFor("check_run", checkRunEvent({ head_sha: "b".repeat(40) }))).not.toBe(base);
    expect(deliveryIdFor("check_run", checkRunEvent({ name: "browser" }))).not.toBe(base);
  });
});

describe("notify-openbot deliver", () => {
  it("accepts on the first attempt", async () => {
    const result = await deliver({
      url: "https://openbot.test",
      secret: "secret",
      eventName: "check_run",
      event: checkRunEvent(),
      fetchImpl: async () => response(202),
      ...quiet,
    });

    expect(result).toMatchObject({ ok: true, attempts: 1, status: 202 });
  });

  it("keeps one id while retrying after a 503", async () => {
    const statuses = [503, 202];
    const deliveryIds: string[] = [];

    const result = await deliver({
      url: "https://openbot.test",
      secret: "secret",
      eventName: "check_run",
      event: checkRunEvent(),
      fetchImpl: async (_url: string, init: { headers: Record<string, string> }) => {
        deliveryIds.push(init.headers["X-OpenBot-Delivery-Id"] ?? "");
        return response(statuses.shift() ?? 500);
      },
      ...quiet,
    });

    expect(result).toMatchObject({ ok: true, attempts: 2, status: 202 });
    expect(deliveryIds).toHaveLength(2);
    expect(new Set(deliveryIds).size).toBe(1);
  });

  it("gives up after four 503s without throwing", async () => {
    const errors: string[] = [];

    const result = await deliver({
      url: "https://openbot.test",
      secret: "secret",
      eventName: "check_run",
      event: checkRunEvent(),
      fetchImpl: async () => response(503),
      ...quiet,
      error: (line: string) => errors.push(line),
    });

    expect(result).toMatchObject({ ok: false, attempts: 4 });
    expect(errors.at(-1)).toContain(`(delivery ${result.deliveryId})`);
  });
});
