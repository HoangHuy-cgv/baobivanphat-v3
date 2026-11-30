import { afterEach, describe, expect, it } from "vitest";

import { targetFor } from "../../scripts/notify-openbot.mjs";

const saved = { ...process.env };

afterEach(() => {
  process.env = { ...saved };
});

describe("notify-openbot target", () => {
  it("maps each GitHub event to its own routine URL", () => {
    process.env.OPENBOT_WEBHOOK_URL = "https://fallback";
    process.env.OPENBOT_PR_MERGED_URL = "https://merged";
    process.env.OPENBOT_REVIEW_URL = "https://review";
    process.env.OPENBOT_CHECK_FAILED_URL = "https://check-failed";
    process.env.OPENBOT_WEBHOOK_SECRET = "secret";

    expect(targetFor("pull_request").url).toBe("https://merged");
    expect(targetFor("pull_request_review").url).toBe("https://review");
    expect(targetFor("workflow_run").url).toBe("https://check-failed");
    expect(targetFor("workflow_dispatch").url).toBe("https://fallback");
    expect(targetFor("pull_request").secret).toBe("secret");
  });

  it("falls back when a specific URL is missing", () => {
    process.env.OPENBOT_WEBHOOK_URL = "https://fallback";
    delete process.env.OPENBOT_PR_MERGED_URL;
    expect(targetFor("pull_request").url).toBe("https://fallback");
  });
});
