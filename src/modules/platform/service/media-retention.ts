import type { Env } from "./auth.ts";

export const MEDIA_RETENTION_DAYS_DEFAULT = 730;

export const MEDIA_RETENTION_DAYS_MIN = 30;

export type RetentionSummary = {
  retentionDays: number;
  cutoff: string;
  checked: number;
  deleted: number;
  kept: number;
};

export function resolveRetentionDays(env: Env, override?: number): number {
  const fromEnv =
    env.MEDIA_RETENTION_DAYS === undefined
      ? Number.NaN
      : Number(env.MEDIA_RETENTION_DAYS);
  const wanted = override ?? fromEnv;
  const days = Number.isFinite(wanted)
    ? Math.floor(wanted)
    : MEDIA_RETENTION_DAYS_DEFAULT;
  return Math.max(MEDIA_RETENTION_DAYS_MIN, days);
}

export async function purgeExpiredMedia(
  env: Env,
  options?: { retentionDays?: number; now?: number },
): Promise<RetentionSummary> {
  const retentionDays = resolveRetentionDays(env, options?.retentionDays);
  const now = options?.now ?? Date.now();
  const cutoff = now - retentionDays * 86400_000;
  let checked = 0;
  let deleted = 0;
  let kept = 0;
  let cursor: string | undefined;
  for (;;) {
    const page = await env.MEDIA.list(
      cursor === undefined ? undefined : { cursor },
    );
    for (const object of page.objects) {
      checked += 1;
      if (object.uploaded.getTime() < cutoff) {
        await env.MEDIA.delete(object.key);
        deleted += 1;
      } else {
        kept += 1;
      }
    }
    if (page.truncated !== true || page.cursor === undefined) break;
    cursor = page.cursor;
  }
  return {
    retentionDays,
    cutoff: new Date(cutoff).toISOString(),
    checked,
    deleted,
    kept,
  };
}
