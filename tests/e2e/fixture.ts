import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import {
  test as base,
  expect,
  type APIRequestContext,
  type Browser,
  type Locator,
  type Page,
  type Response as PageResponse,
} from "@playwright/test";

export { expect, type APIRequestContext, type Browser, type Locator, type Page, type PageResponse };

const root = path.resolve(import.meta.dirname, "../..");

export const FIXTURE = {
  phone: "0901000001",
  password: "VanPhat!2026",
} as const;

export const MOBILE_390 = { width: 390, height: 844 } as const;

const guardedPages = new WeakSet<Page>();
let runtimeErrors: string[] = [];

function attachRuntimeGuard(page: Page): void {
  if (guardedPages.has(page)) return;
  guardedPages.add(page);
  page.on("pageerror", (error) => {
    runtimeErrors.push(`[pageerror] ${error.message}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 500) {
      runtimeErrors.push(`[http ${response.status()}] ${response.request().method()} ${response.url()}`);
    }
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    // 4xx refusal responses are explicitly tested in specs and logged by Chromium itself.
    if (text.includes("the server responded with a status of 4")) return;
    runtimeErrors.push(`[console.error] ${text}`);
  });
}

export const test = base.extend({
  page: async ({ page }, use) => {
    attachRuntimeGuard(page);
    await use(page);
  },
});

test.beforeEach(() => {
  runtimeErrors = [];
});

test.afterEach(() => {
  expect(runtimeErrors, "Unexpected browser runtime, console.error, or HTTP 5xx errors").toEqual([]);
});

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
  attachRuntimeGuard(page);
  const response = await page.request.post("/api/dev/session", { data: { phone } });
  if (!response.ok()) {
    throw new Error(`tests/e2e: dev session answered ${response.status()} for ${phone}`);
  }
  await page.goto("/");
}

/** Verifies zero horizontal overflow, fitted desktop frame, and optional mobile tap target minimums. */
export async function expectViewportFit(
  page: Page,
  options: { allowPageScroll?: boolean; minTapTargetPx?: number } = {},
): Promise<void> {
  const metrics = await page.evaluate((minPx) => {
    const doc = document.documentElement;
    const smallTargets: string[] = [];
    if (minPx !== undefined) {
      for (const el of document.querySelectorAll("button, a, select, input")) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (rect.height < minPx) {
          smallTargets.push(`${el.tagName.toLowerCase()}:${Math.round(rect.height)}px`);
        }
      }
    }
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      scrollHeight: doc.scrollHeight,
      innerHeight: window.innerHeight,
      smallTargets,
    };
  }, options.minTapTargetPx);
  expect(metrics.scrollWidth, "horizontal overflow").toBeLessThanOrEqual(metrics.clientWidth);
  if (options.allowPageScroll !== true) {
    expect(metrics.scrollHeight, "vertical page overflow").toBeLessThanOrEqual(metrics.innerHeight);
  }
  if (options.minTapTargetPx !== undefined) {
    expect(metrics.smallTargets, `tap targets < ${options.minTapTargetPx}px`).toEqual([]);
  }
}

/** Signs a page in at the 390×844 phone viewport used by the mobile drawer checks. */
export async function newMobilePage(browser: Browser, phone: string): Promise<Page> {
  const context = await browser.newContext({ viewport: MOBILE_390 });
  const page = await context.newPage();
  await establishSession(page, phone);
  return page;
}

/** Asserts an element is fully inside the viewport and receives the tap at its own center. */
export async function expectTapTarget(
  locator: Locator,
  viewport: { width: number; height: number },
): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box, "element has no layout box").not.toBeNull();
  expect(box!.x, "left edge inside viewport").toBeGreaterThanOrEqual(0);
  expect(box!.y, "top edge inside viewport").toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width, "right edge inside viewport").toBeLessThanOrEqual(viewport.width + 0.5);
  expect(box!.y + box!.height, "bottom edge inside viewport").toBeLessThanOrEqual(viewport.height + 0.5);
  const hit = await locator.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return target !== null && (target === element || element.contains(target));
  });
  expect(hit, "element center is covered by another element").toBe(true);
}

/** Asserts a scope has no descendant past the viewport's right edge and the page itself does not scroll sideways. */
export async function expectNoHorizontalOverflow(page: Page, selector: string): Promise<void> {
  const report = await page.evaluate((scope) => {
    const root = document.querySelector(scope);
    if (!root) return { missing: true, pageScrollWidth: 0, pageClientWidth: 0, past: [] as string[] };
    const limit = window.innerWidth + 0.5;
    const past = [...root.querySelectorAll("*")]
      .filter((element) => element.getBoundingClientRect().right > limit)
      .slice(0, 8)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)}@${Math.round(element.getBoundingClientRect().right)}px`);
    return {
      missing: false,
      pageScrollWidth: document.documentElement.scrollWidth,
      pageClientWidth: document.documentElement.clientWidth,
      past,
    };
  }, selector);
  expect(report.missing, `${selector} was not rendered`).toBe(false);
  expect(report.past, `elements past the viewport inside ${selector}`).toEqual([]);
  expect(report.pageScrollWidth, "horizontal page overflow").toBeLessThanOrEqual(report.pageClientWidth);
}
