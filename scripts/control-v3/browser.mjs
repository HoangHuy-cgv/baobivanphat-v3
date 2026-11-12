import { existsSync, mkdirSync } from "node:fs";
import net from "node:net";
import path from "node:path";

import { ControlError } from "./cli.mjs";

export const baseUrl = (
  process.env.CONTROL_BASE_URL ??
  process.env.VERIFY_BASE_URL ??
  "http://localhost:5173"
).replace(/\/+$/, "");

function portOf(url) {
  const parsed = new URL(url);
  if (parsed.port !== "") return Number(parsed.port);
  return parsed.protocol === "https:" ? 443 : 80;
}

function probe(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, host);
    socket.once("connect", () => {
      socket.end();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

export async function reach() {
  if (!(await probe(new URL(baseUrl).hostname, portOf(baseUrl)))) {
    return { reachable: false, status: null };
  }
  try {
    const response = await fetch(`${baseUrl}/api/access/me`, {
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    return { reachable: true, status: response.status };
  } catch {
    return { reachable: false, status: null };
  }
}

export async function browserStatus() {
  try {
    const { chromium } = await import("@playwright/test");
    const executable = chromium.executablePath();
    return { name: "chromium", available: existsSync(executable), executable };
  } catch {
    return { name: "chromium", available: false, executable: null };
  }
}

export function unreachableMessage() {
  return `dev server not reachable at ${baseUrl} — run pnpm dev first, or set CONTROL_BASE_URL to the running app`;
}

export function browserMessage() {
  return "chromium is not installed — run pnpm exec playwright install chromium";
}

export function plan(target, options, extra) {
  const entry = new URL(target.entryPath, baseUrl).href;
  const viewport = options.viewport ?? { name: "desktop", width: 1920, height: 1080 };
  return {
    dryRun: true,
    route: target.entryPath,
    url: entry,
    phone: options.phone,
    viewport: `${viewport.width}x${viewport.height}`,
    steps: [
      "launch chromium",
      options.phone === "none"
        ? "anonymous session (no /api/dev/session call)"
        : `POST ${baseUrl}/api/dev/session as ${options.phone}`,
      `open ${entry}`,
      ...(options.click ? [`click [data-testid="${options.click}"]`] : []),
      ...extra,
    ],
  };
}

async function postDevSession(apiRequest, phone) {
  if (phone === "none") return;
  let response;
  try {
    response = await apiRequest.post(`${baseUrl}/api/dev/session`, {
      data: { phone },
      failOnStatusCode: false,
    });
  } catch {
    throw new ControlError(unreachableMessage());
  }
  if (response.ok()) return;
  const body = await response.json().catch(() => null);
  const code = body !== null && typeof body.error === "string" ? body.error : "";
  if (response.status() === 404) {
    throw new ControlError(
      `dev sign-in is disabled at ${baseUrl} — run pnpm dev, not a production build`,
    );
  }
  if (code === "dev_seed_missing") {
    throw new ControlError(
      `the dev database has no employee ${phone} — run POST /api/dev/seed with the DEV_SEED_KEY from .dev.vars (pnpm test:e2e seeds it)`,
    );
  }
  throw new ControlError(
    `dev sign-in answered ${response.status()}${code === "" ? "" : ` ${code}`} — seed the dev database (POST /api/dev/seed) and run pnpm dev`,
  );
}

async function signIn(context, phone) {
  return postDevSession(context.request, phone);
}

export async function exportSessionState(phone, outPath) {
  const reached = await reach();
  if (!reached.reachable) throw new ControlError(unreachableMessage());
  const { request } = await import("@playwright/test");
  const api = await request.newContext({ baseURL: baseUrl });
  try {
    await postDevSession(api, phone);
    mkdirSync(path.dirname(outPath), { recursive: true });
    await api.storageState({ path: outPath });
    return { phone, url: baseUrl, statePath: outPath };
  } finally {
    await api.dispose();
  }
}

async function screenIdentity(page) {
  const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
  const heading = page.locator("main h1").first();
  if ((await heading.count()) > 0) {
    const name = clean(await heading.innerText());
    if (name !== "") return { name, source: "heading" };
  }
  const current = page.locator('nav a[aria-current="page"]').first();
  if ((await current.count()) > 0) {
    const name = clean(await current.innerText());
    if (name !== "") return { name, source: "nav" };
  }
  const title = clean(await page.title());
  return { name: title === "" ? "unknown" : title, source: "title" };
}

/**
 * Every screen the shell offers this account, read from the sidebar the user reads.
 * A screen with no route cannot appear here, and a route nobody links is not a screen.
 */
export async function shellScreens(page) {
  const links = await page.locator("aside.sidebar a[href^='/']").all();
  const screens = [];
  const seen = new Set();
  for (const link of links) {
    const href = await link.getAttribute("href");
    if (href === null || seen.has(href)) continue;
    seen.add(href);
    const listed = await link.getAttribute("data-screen");
    const label = (await link.innerText()).replace(/\s+/g, " ").trim();
    screens.push({ route: href.split("?")[0], screen: listed, label });
  }
  return screens;
}

async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const running = document.getAnimations().map((animation) => animation.finished.catch(() => undefined));
    await Promise.race([Promise.all(running), new Promise((resolve) => setTimeout(resolve, 2000))]);
  });
}

function attachCollectors(page, sink) {
  page.on("console", (message) => {
    sink.console.push({
      type: message.type(),
      text: message.text(),
      location: message.location(),
    });
  });
  page.on("pageerror", (error) => {
    const stack = typeof error.stack === "string" ? error.stack.split("\n").slice(0, 3).join("\n") : "";
    sink.pageErrors.push({ message: error.message, stack });
  });
  page.on("requestfailed", (request) => {
    sink.requests.push({
      method: request.method(),
      url: request.url(),
      status: null,
      failure: request.failure()?.errorText ?? "failed",
    });
  });
  page.on("response", (response) => {
    const status = response.status();
    if (status < 400) return;
    sink.requests.push({
      method: response.request().method(),
      url: response.url(),
      status,
      failure: null,
    });
  });
}

export async function withScreen(target, options, run) {
  const reached = await reach();
  if (!reached.reachable) throw new ControlError(unreachableMessage());
  const { chromium, devices } = await import("@playwright/test");
  let browser;
  try {
    browser = await chromium.launch();
  } catch {
    throw new ControlError(browserMessage());
  }
  try {
    const viewport = options.viewport ?? { name: "desktop", width: 1920, height: 1080 };
    const context = await browser.newContext({
      ...devices["Desktop Chrome"],
      viewport: { width: viewport.width, height: viewport.height },
      ...(viewport.width < 768 ? { hasTouch: true } : {}),
    });
    await signIn(context, options.phone);
    const page = await context.newPage();
    const sink = { console: [], pageErrors: [], requests: [] };
    attachCollectors(page, sink);
    const url = new URL(target.entryPath, baseUrl).href;
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    if (options.click) {
      const trigger = page.getByTestId(options.click).first();
      await trigger.waitFor({ state: "visible", timeout: 10000 });
      await trigger.click();
      await settle(page);
    }
    const identity = await screenIdentity(page);
    const landed = { url: page.url(), screen: identity.name, screenSource: identity.source };
    return await run(page, landed, sink);
  } finally {
    await browser.close();
  }
}
