import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { APIRequestContext } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "../..");

export const FIXTURE = {
  phone: "0901000001",
  password: "VanPhat!2026",
} as const;

async function devSeedKey(): Promise<string> {
  const file = path.join(root, ".dev.vars");
  if (!existsSync(file)) return "";
  const text = await readFile(file, "utf8");
  const match = /^DEV_SEED_KEY\s*=\s*(.*)$/m.exec(text);
  const value = match?.[1];
  return value ? value.trim().replace(/^["']|["']$/g, "") : "";
}

export async function resetFixture(request: APIRequestContext): Promise<void> {
  const key = await devSeedKey();
  if (!key) throw new Error("tests/e2e: DEV_SEED_KEY is missing from .dev.vars");
  const response = await request.post("/api/dev/seed", { headers: { "x-seed-key": key } });
  if (response.status() !== 200) {
    throw new Error(`tests/e2e: seed answered ${response.status()}, is pnpm dev running?`);
  }
}
