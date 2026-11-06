import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { APIRequestContext, Page } from "@playwright/test";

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
  if (!key) throw new Error("tests/e2e: DEV_SEED_KEY is missing from .dev.vars; copy .dev.vars.example and fill it");
  let response;
  try {
    response = await request.post("/api/dev/seed", { headers: { "x-seed-key": key } });
  } catch (error) {
    const base = process.env.VERIFY_BASE_URL ?? "http://localhost:5173";
    throw new Error(`tests/e2e: the dev server does not answer at ${base}; start pnpm dev`, { cause: error });
  }
  if (response.status() !== 200) {
    throw new Error(`tests/e2e: seed answered ${response.status()}, is pnpm dev running?`);
  }
}

export async function establishSession(page: Page, phone: string): Promise<void> {
  const response = await page.request.post("/api/dev/session", { data: { phone } });
  if (!response.ok()) {
    throw new Error(`tests/e2e: dev session answered ${response.status()} for ${phone}`);
  }
  await page.goto("/");
}
