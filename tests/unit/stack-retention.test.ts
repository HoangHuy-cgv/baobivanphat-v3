import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { Env } from "../../src/modules/platform/public.ts";
import {
  MEDIA_RETENTION_DAYS_DEFAULT,
  MEDIA_RETENTION_DAYS_MIN,
  purgeExpiredMedia,
} from "../../src/modules/platform/public.ts";

const root = path.resolve(import.meta.dirname, "..", "..");
const DAY = 86400_000;
const now = new Date("2026-12-08T00:00:00.000Z").getTime();

function mockEnv(deleted: string[]): Env {
  return {
    MEDIA: {
      async list() {
        return {
          objects: [
            {
              key: "delivery-photo-11111111-1111-4111-8111-111111111111.png",
              uploaded: new Date(now - 800 * DAY),
            },
            {
              key: "design-file-22222222-2222-4222-8222-222222222222.pdf",
              uploaded: new Date(now - 800 * DAY),
            },
            {
              key: "delivery-photo-33333333-3333-4333-8333-333333333333.png",
              uploaded: new Date(now - 10 * DAY),
            },
          ],
          truncated: false,
          cursor: undefined,
        };
      },
      async delete(key: string) {
        deleted.push(key);
      },
    },
  } as unknown as Env;
}

describe("stack retention docs", () => {
  it("runs the sweep weekly, not nightly", () => {
    const config = readFileSync(
      path.join(root, "cloudflare.config.ts"),
      "utf8",
    );
    expect(config).toContain('schedule: "0 3 * * 1"');
  });

  it("pins the retention window the stack doc names", () => {
    expect(MEDIA_RETENTION_DAYS_DEFAULT).toBe(730);
    expect(MEDIA_RETENTION_DAYS_MIN).toBe(30);
  });

  it("sweeps every prefix alike, with no per-prefix exemption", async () => {
    const deleted: string[] = [];
    const summary = await purgeExpiredMedia(mockEnv(deleted), { now });
    expect(deleted.sort()).toEqual([
      "delivery-photo-11111111-1111-4111-8111-111111111111.png",
      "design-file-22222222-2222-4222-8222-222222222222.pdf",
    ]);
    expect(summary).toMatchObject({ checked: 3, deleted: 2, kept: 1 });
  });
});
