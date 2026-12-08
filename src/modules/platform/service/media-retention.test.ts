import { describe, expect, it } from "vitest";

import type { Env } from "./auth.ts";
import {
  DESIGN_FILE_RETENTION_DAYS,
  MEDIA_RETENTION_DAYS_DEFAULT,
  MEDIA_RETENTION_DAYS_MIN,
  purgeExpiredMedia,
  resolveDesignRetentionDays,
  resolveRetentionDays,
} from "./media-retention.ts";

const DAY = 86400_000;

type StoredObject = { uploaded: Date };

function mockEnv(
  objects: Record<string, StoredObject>,
  deleted: string[],
): Env {
  return {
    MEDIA: {
      async list(options?: { cursor?: string }) {
        const keys = Object.keys(objects).sort();
        const start =
          options?.cursor === undefined ? 0 : Number(options.cursor);
        const page = keys.slice(start, start + 2);
        const next = start + 2;
        return {
          objects: page.map((key) => ({
            key,
            uploaded: (objects[key] as StoredObject).uploaded,
          })),
          truncated: next < keys.length,
          cursor: next < keys.length ? String(next) : undefined,
        };
      },
      async delete(key: string) {
        deleted.push(key);
      },
    },
  } as unknown as Env;
}

describe("resolveRetentionDays", () => {
  it("defaults to 730 days", () => {
    expect(resolveRetentionDays({} as Env)).toBe(MEDIA_RETENTION_DAYS_DEFAULT);
    expect(MEDIA_RETENTION_DAYS_DEFAULT).toBe(730);
  });

  it("enforces the 30-day safety floor", () => {
    expect(MEDIA_RETENTION_DAYS_MIN).toBe(30);
    expect(resolveRetentionDays({ MEDIA_RETENTION_DAYS: "7" } as Env)).toBe(30);
    expect(resolveRetentionDays({} as Env, 1)).toBe(30);
  });

  it("honours an explicit override above the floor", () => {
    expect(resolveRetentionDays({} as Env, 90)).toBe(90);
    expect(resolveRetentionDays({ MEDIA_RETENTION_DAYS: "365" } as Env)).toBe(
      365,
    );
  });
});

describe("resolveDesignRetentionDays", () => {
  it("keeps design files for 3 years", () => {
    expect(DESIGN_FILE_RETENTION_DAYS).toBe(1095);
    expect(resolveDesignRetentionDays({} as Env)).toBe(1095);
  });

  it("never drops below 3 years, even with a hostile configured window", () => {
    expect(
      resolveDesignRetentionDays({ MEDIA_RETENTION_DAYS: "7" } as Env),
    ).toBe(1095);
    expect(resolveDesignRetentionDays({} as Env, 1)).toBe(1095);
  });

  it("honours a longer explicit window above 3 years", () => {
    expect(resolveDesignRetentionDays({} as Env, 1500)).toBe(1500);
    expect(
      resolveDesignRetentionDays({ MEDIA_RETENTION_DAYS: "1500" } as Env),
    ).toBe(1500);
  });
});

describe("purgeExpiredMedia", () => {
  const now = new Date("2026-12-03T00:00:00.000Z").getTime();

  it("deletes objects older than the cutoff and keeps the rest", async () => {
    const deleted: string[] = [];
    const env = mockEnv(
      {
        "old-design": { uploaded: new Date(now - 800 * DAY) },
        "edge-design": { uploaded: new Date(now - 700 * DAY) },
        "new-photo": { uploaded: new Date(now - 10 * DAY) },
      },
      deleted,
    );
    const summary = await purgeExpiredMedia(env, { retentionDays: 730, now });
    expect(deleted).toEqual(["old-design"]);
    expect(summary).toMatchObject({
      checked: 3,
      deleted: 1,
      kept: 2,
      retentionDays: 730,
    });
  });

  it("pages through the whole bucket", async () => {
    const deleted: string[] = [];
    const objects: Record<string, StoredObject> = {};
    for (let index = 0; index < 5; index += 1) {
      objects[`old-${index}`] = { uploaded: new Date(now - 800 * DAY) };
    }
    const env = mockEnv(objects, deleted);
    const summary = await purgeExpiredMedia(env, { retentionDays: 730, now });
    expect(deleted.sort()).toEqual([
      "old-0",
      "old-1",
      "old-2",
      "old-3",
      "old-4",
    ]);
    expect(summary).toMatchObject({ checked: 5, deleted: 5, kept: 0 });
  });

  it("never wipes recent media even with a hostile configured window", async () => {
    const deleted: string[] = [];
    const env = mockEnv(
      { "fresh-photo": { uploaded: new Date(now - 10 * DAY) } },
      deleted,
    );
    const summary = await purgeExpiredMedia(env, { retentionDays: 1, now });
    expect(summary.retentionDays).toBe(30);
    expect(deleted).toEqual([]);
    expect(summary).toMatchObject({ checked: 1, deleted: 0, kept: 1 });
  });

  it("keeps design files under a hostile window while purging other expired media", async () => {
    const deleted: string[] = [];
    const env = mockEnv(
      {
        "design-file-11111111-1111-4111-8111-111111111111.png": {
          uploaded: new Date(now - 40 * DAY),
        },
        "return-photo-22222222-2222-4222-8222-222222222222.png": {
          uploaded: new Date(now - 40 * DAY),
        },
      },
      deleted,
    );
    const summary = await purgeExpiredMedia(env, { retentionDays: 1, now });
    expect(summary.retentionDays).toBe(30);
    expect(summary.designRetentionDays).toBe(1095);
    expect(deleted).toEqual([
      "return-photo-22222222-2222-4222-8222-222222222222.png",
    ]);
    expect(summary).toMatchObject({ checked: 2, deleted: 1, kept: 1 });
  });
});
