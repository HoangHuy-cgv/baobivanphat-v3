import { describe, expect, it } from "vitest";

import { deliver, deliveryIdFor } from "../../scripts/notify-openbot.mjs";

function mergedPullRequestEvent(overrides: { headSha?: string; number?: number } = {}) {
  const number = overrides.number ?? 12;
  return {
    action: "closed",
    number,
    repository: { full_name: "HoangHuy-cgv/baobivanphat-v3" },
    pull_request: {
      number,
      merged: true,
      head: { sha: overrides.headSha ?? "a".repeat(40) },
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
  it("keeps the same id when the same merged pull request is delivered twice", () => {
    expect(deliveryIdFor("pull_request", mergedPullRequestEvent())).toBe(
      deliveryIdFor("pull_request", mergedPullRequestEvent()),
    );
  });

  it("uses a different id for a different head_sha or pull request number", () => {
    const base = deliveryIdFor("pull_request", mergedPullRequestEvent());

    const otherHeadSha = mergedPullRequestEvent({ headSha: "b".repeat(40) });
    expect(deliveryIdFor("pull_request", otherHeadSha)).not.toBe(base);
    expect(deliveryIdFor("pull_request", mergedPullRequestEvent({ number: 13 }))).not.toBe(base);
  });
});

describe("notify-openbot deliver", () => {
  it("accepts on the first attempt", async () => {
    const result = await deliver({
      url: "https://openbot.test",
      secret: "secret",
      eventName: "pull_request",
      event: mergedPullRequestEvent(),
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
      eventName: "pull_request",
      event: mergedPullRequestEvent(),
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
      eventName: "pull_request",
      event: mergedPullRequestEvent(),
      fetchImpl: async () => response(503),
      ...quiet,
      error: (line: string) => errors.push(line),
    });

    expect(result).toMatchObject({ ok: false, attempts: 4 });
    expect(errors.at(-1)).toContain(`(delivery ${result.deliveryId})`);
  });
});
