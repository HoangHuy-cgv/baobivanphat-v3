import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

import {
  test as base,
  expect,
  type APIRequestContext,
  type Browser,
  type Locator,
  type Page,
  type Response as PageResponse,
  type TestInfo,
} from "@playwright/test";

export { expect, type APIRequestContext, type Browser, type Locator, type Page, type PageResponse };

const root = path.resolve(import.meta.dirname, "../..");

export const FIXTURE = {
  phone: "0901000001",
  password: "VanPhat!2026",
} as const;

export const MOBILE_390 = { width: 390, height: 844 } as const;

const evidenceRoot = path.join(root, ".audit", "evidence");
const runStamp = (process.env.E2E_STARTED_AT ?? new Date().toISOString()).replace(/[:.]/g, "-");

type EvidenceSink = {
  console: Array<{ type: string; text: string }>;
  failed: Array<{ method: string; url: string; status: number | null; failure: string | null }>;
};

const sinks = new WeakMap<Page, EvidenceSink>();
const evidencePages = new Set<Page>();

function sinkOf(page: Page): EvidenceSink {
  const existing = sinks.get(page);
  if (existing !== undefined) return existing;
  const created: EvidenceSink = { console: [], failed: [] };
  sinks.set(page, created);
  return created;
}

function testSlug(title: string): string {
  const plain = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return `${plain === "" ? "test" : plain}-${createHash("sha1").update(title).digest("hex").slice(0, 6)}`;
}

function writeEvidence(dir: string, name: string, value: unknown): void {
  writeFileSync(path.join(dir, name), `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

const guardedPages = new WeakSet<Page>();
let runtimeErrors: string[] = [];

function attachRuntimeGuard(page: Page): void {
  if (guardedPages.has(page)) return;
  guardedPages.add(page);
  const sink = sinkOf(page);
  page.on("pageerror", (error) => {
    runtimeErrors.push(`[pageerror] ${error.message}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 500) {
      runtimeErrors.push(`[http ${response.status()}] ${response.request().method()} ${response.url()}`);
    }
    if (response.status() >= 400) {
      sink.failed.push({
        method: response.request().method(),
        url: response.url(),
        status: response.status(),
        failure: null,
      });
    }
  });
  page.on("requestfailed", (request) => {
    sink.failed.push({
      method: request.method(),
      url: request.url(),
      status: null,
      failure: request.failure()?.errorText ?? "failed",
    });
  });
  page.on("console", (message) => {
    sink.console.push({ type: message.type(), text: message.text() });
    if (message.type() !== "error") return;
    const text = message.text();
    if (text.includes("the server responded with a status of 4")) return;
    runtimeErrors.push(`[console.error] ${text}`);
  });
}

function evidenceOf(testInfo: TestInfo): { ids: string[]; slug: string; dir: string } | null {
  const ids = testInfo.tags.filter((tag) => /^@[A-Z]\d+$/.test(tag)).map((tag) => tag.slice(1));
  if (ids.length === 0) return null;
  const slug = `${runStamp}-${testSlug(testInfo.title)}`;
  return { ids, slug, dir: path.join(evidenceRoot, "by-test", slug) };
}

function pageIndex(page: Page): number {
  return [...evidencePages].indexOf(page);
}

async function capturePages(evidence: { dir: string }, pages: Page[]): Promise<void> {
  mkdirSync(evidence.dir, { recursive: true });
  for (const page of pages) {
    if (page.isClosed()) continue;
    const index = pageIndex(page);
    writeEvidence(evidence.dir, `console-${index}.json`, sinks.get(page)?.console ?? []);
    writeEvidence(evidence.dir, `network-${index}.json`, sinks.get(page)?.failed ?? []);
    let aria: unknown;
    try {
      aria = await page.ariaSnapshotJSON();
    } catch (error) {
      aria = { error: error instanceof Error ? error.message : String(error) };
    }
    try {
      await page.screenshot({ path: path.join(evidence.dir, `shot-${index}.png`) });
    } catch {}
    writeEvidence(evidence.dir, `aria-${index}.json`, aria);
  }
}

async function captureEvidence(testInfo: TestInfo): Promise<void> {
  const evidence = evidenceOf(testInfo);
  if (evidence === null) return;
  try {
    await capturePages(evidence, [...evidencePages]);
    const pages = [...evidencePages].map((page) => {
      let url = "";
      try {
        url = page.url();
      } catch {}
      return { url, closed: page.isClosed() };
    });
    const manifest = {
      ids: evidence.ids,
      file: testInfo.file,
      title: testInfo.title,
      status: testInfo.status,
      durationMs: testInfo.duration,
      pages,
      dir: evidence.dir,
    };
    writeEvidence(evidence.dir, "run.json", manifest);
    for (const id of evidence.ids) {
      const idDir = path.join(evidenceRoot, id);
      mkdirSync(idDir, { recursive: true });
      writeEvidence(idDir, `${evidence.slug}.json`, manifest);
    }
  } catch (error) {
    console.warn(
      `tests/e2e: evidence not written for ${testInfo.title}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function trackPage(page: Page): void {
  evidencePages.add(page);
  attachRuntimeGuard(page);
}

export const test = base.extend<{ evidence: void }>({
  evidence: [
    async ({ browser }, use, testInfo) => {
      const originalNewContext = browser.newContext.bind(browser);
      browser.newContext = (async (options?: Parameters<typeof originalNewContext>[0]) => {
        const context = await originalNewContext(options);
        const originalClose = context.close.bind(context);
        context.close = (async (closeOptions?: Parameters<typeof originalClose>[0]) => {
          const evidence = evidenceOf(testInfo);
          if (evidence !== null) {
            try {
              await capturePages(evidence, context.pages());
            } catch (error) {
              console.warn(
                `tests/e2e: close capture failed: ${error instanceof Error ? error.message : String(error)}`,
              );
            }
          }
          return originalClose(closeOptions);
        }) as typeof context.close;
        context.on("page", trackPage);
        for (const page of context.pages()) trackPage(page);
        return context;
      }) as typeof browser.newContext;
      await use();
      browser.newContext = originalNewContext as typeof browser.newContext;
    },
    { auto: true },
  ],
  page: async ({ page }, use) => {
    trackPage(page);
    await use(page);
  },
});

test.beforeEach(() => {
  runtimeErrors = [];
  evidencePages.clear();
});

test.afterEach(async ({}, testInfo) => {
  await captureEvidence(testInfo);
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

export async function newMobilePage(browser: Browser, phone: string): Promise<Page> {
  const context = await browser.newContext({ viewport: MOBILE_390 });
  const page = await context.newPage();
  await establishSession(page, phone);
  return page;
}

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

export async function setChipChecked(input: Locator, on: boolean): Promise<void> {
  if ((await input.isChecked()) === on) return;
  await input.evaluate((node) => {
    const host = (node.closest("label") ?? node) as HTMLElement;
    host.click();
  });
  await expect(input).toBeChecked({ checked: on });
}
