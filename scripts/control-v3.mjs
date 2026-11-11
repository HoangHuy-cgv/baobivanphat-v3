import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const runDir = path.join(root, "test-results", "evidence", "control-v3");
const DEFAULT_PHONE = "0901000003";
const baseUrl = (
  process.env.CONTROL_BASE_URL ??
  process.env.VERIFY_BASE_URL ??
  "http://localhost:5173"
).replace(/\/+$/, "");

const ROUTE_ALIASES = {
  "sign-in": "/sign-in",
  catalog: "/catalog",
  sales: "/sales",
  "sales-order-create": "/sales",
  money: "/money",
  purchase: "/purchase",
  production: "/production",
  inventory: "/inventory",
  me: "/me",
};

class ControlError extends Error {}

function fail(message) {
  console.error(`control-v3: ${message}`);
  process.exit(1);
}

function resolveTarget(target) {
  if (!target) {
    throw new ControlError(
      'a route path or screen name is required (e.g. "/sales", "/catalog", "/sign-in")',
    );
  }
  const entryPath = target.startsWith("/") ? target : (ROUTE_ALIASES[target] ?? `/${target}`);
  const slug = target.replace(/^\/+/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "home";
  return { slug, entryPath };
}

function printHelp(stream = process.stdout) {
  stream.write(`control-v3 — drive the running app through the repo's Playwright install.

Usage
  node scripts/control-v3.mjs doctor
  node scripts/control-v3.mjs open <route> [--phone <phone>] [--dry-run]
  node scripts/control-v3.mjs snapshot <route> [--phone <phone>] [--click <testid>] [--dry-run]
  node scripts/control-v3.mjs console <route> [--phone <phone>] [--click <testid>] [--dry-run]
  node scripts/control-v3.mjs network-log <route> [--phone <phone>] [--click <testid>] [--dry-run]
  node scripts/control-v3.mjs maintain [--dry-run]
  node scripts/control-v3.mjs --help

Commands
  doctor       Probe the app and browser, print one JSON report. Exit 0 when usable.
  open         Sign in as the given role phone (default ${DEFAULT_PHONE}) and navigate to <route>.
  snapshot     Navigate to <route>, optionally click a [data-testid] control, and write
               a PNG screenshot plus a JSON ARIA snapshot under test-results/evidence/control-v3/.
  console      Navigate to <route> and print the console messages and page errors it logged.
               Exit 1 when the page logged an error: a correct screenshot is not a correct screen.
  network-log  Navigate to <route> and print every request that failed or answered 400 or worse.
               Exit 1 when there is one.
  maintain     Open every route in turn and report the screen each one lands on. Exit 1 when a
               route logs a page error or lands on no recognisable screen.

Options
  --phone <phone>   Employee phone for POST /api/dev/session (default ${DEFAULT_PHONE};
                    pass "none" for anonymous /sign-in checks).
  --click <testid>  Click [data-testid="<testid>"] before capturing a snapshot.
  --dry-run         Print the execution plan in JSON without launching Chromium or writing files.
  -h, --help        Show help.
`);
}

function parseArgs(rest, command) {
  const flags = new Set();
  const options = { phone: DEFAULT_PHONE, click: null };
  const positionals = [];
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--dry-run") flags.add("dry-run");
    else if (arg === "--help" || arg === "-h") flags.add("help");
    else if (arg === "--phone") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--phone requires a phone number or 'none'");
      options.phone = next;
      i += 1;
    } else if (arg === "--click") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--click requires a data-testid value");
      options.click = next;
      i += 1;
    } else if (arg.startsWith("-")) {
      throw new ControlError(
        `unknown option "${arg}" — run "node scripts/control-v3.mjs ${command} --help"`,
      );
    } else {
      positionals.push(arg);
    }
  }
  return { flags, options, positionals };
}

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

async function reach() {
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

async function browserStatus() {
  try {
    const { chromium } = await import("@playwright/test");
    const executable = chromium.executablePath();
    return { name: "chromium", available: existsSync(executable), executable };
  } catch {
    return { name: "chromium", available: false, executable: null };
  }
}

function unreachableMessage() {
  return `dev server not reachable at ${baseUrl} — run pnpm dev first, or set CONTROL_BASE_URL to the running app`;
}

function browserMessage() {
  return "chromium is not installed — run pnpm exec playwright install chromium";
}

async function runDoctor(rest) {
  const { flags, positionals } = parseArgs(rest, "doctor");
  if (flags.has("help")) return printHelp();
  if (positionals.length > 0) {
    throw new ControlError('doctor takes no arguments — run "node scripts/control-v3.mjs --help"');
  }
  const [reached, browser] = await Promise.all([reach(), browserStatus()]);
  const report = {
    url: baseUrl,
    reachable: reached.reachable,
    httpStatus: reached.status,
    browser,
    usable: reached.reachable && browser.available,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!reached.reachable) fail(unreachableMessage());
  if (!browser.available) fail(browserMessage());
}

function plan(target, options, extra) {
  const entry = new URL(target.entryPath, baseUrl).href;
  return {
    dryRun: true,
    route: target.entryPath,
    url: entry,
    phone: options.phone,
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

async function signIn(context, phone) {
  if (phone === "none") return;
  let response;
  try {
    response = await context.request.post(`${baseUrl}/api/dev/session`, {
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

async function withScreen(target, options, run) {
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
    const context = await browser.newContext({
      ...devices["Desktop Chrome"],
      viewport: { width: 1920, height: 1080 },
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

async function runOpen(rest) {
  const { flags, options, positionals } = parseArgs(rest, "open");
  if (flags.has("help")) return printHelp();
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    console.log(JSON.stringify(plan(target, options, ["print route, url, and screen name"]), null, 2));
    return;
  }
  const landed = await withScreen(target, options, async (_page, result) => result);
  console.log(JSON.stringify({ route: target.entryPath, url: landed.url, screen: landed.screen }, null, 2));
}

async function runSnapshot(rest) {
  const { flags, options, positionals } = parseArgs(rest, "snapshot");
  if (flags.has("help")) return printHelp();
  const target = resolveTarget(positionals[0]);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const pngPath = path.join(runDir, `${target.slug}-${stamp}.png`);
  const jsonPath = path.join(runDir, `${target.slug}-${stamp}.json`);
  if (flags.has("dry-run")) {
    console.log(
      JSON.stringify(plan(target, options, [`write ${pngPath}`, `write ${jsonPath}`]), null, 2),
    );
    return;
  }
  const captured = await withScreen(target, options, async (page, landed) => {
    mkdirSync(runDir, { recursive: true });
    await page.screenshot({ path: pngPath });
    const aria = await page.ariaSnapshotJSON();
    const document = {
      route: target.entryPath,
      url: landed.url,
      screen: landed.screen,
      capturedAt: new Date().toISOString(),
      viewport: page.viewportSize(),
      aria,
    };
    writeFileSync(jsonPath, `${JSON.stringify(document, null, 2)}\n`, "utf8");
    return { png: pngPath, json: jsonPath, ...landed };
  });
  console.log(
    JSON.stringify(
      {
        route: target.entryPath,
        url: captured.url,
        screen: captured.screen,
        png: captured.png,
        json: captured.json,
      },
      null,
      2,
    ),
  );
}

async function runConsole(rest) {
  const { flags, options, positionals } = parseArgs(rest, "console");
  if (flags.has("help")) return printHelp();
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    console.log(
      JSON.stringify(
        plan(target, options, ["collect console messages", "collect page errors"]),
        null,
        2,
      ),
    );
    return;
  }
  const report = await withScreen(target, options, async (_page, landed, sink) => ({
    route: target.entryPath,
    url: landed.url,
    screen: landed.screen,
    messages: sink.console,
    pageErrors: sink.pageErrors,
  }));
  console.log(JSON.stringify(report, null, 2));
  const errors = report.messages.filter((message) => message.type === "error").length;
  if (errors > 0 || report.pageErrors.length > 0) {
    fail(
      `${target.entryPath} logged ${errors} console error(s) and ${report.pageErrors.length} page error(s) — a correct screenshot is not a correct screen`,
    );
  }
}

async function runNetworkLog(rest) {
  const { flags, options, positionals } = parseArgs(rest, "network-log");
  if (flags.has("help")) return printHelp();
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    console.log(
      JSON.stringify(plan(target, options, ["collect failed and 4xx/5xx requests"]), null, 2),
    );
    return;
  }
  const report = await withScreen(target, options, async (_page, landed, sink) => ({
    route: target.entryPath,
    url: landed.url,
    screen: landed.screen,
    requests: sink.requests,
  }));
  console.log(JSON.stringify(report, null, 2));
  if (report.requests.length > 0) {
    fail(
      `${target.entryPath} made ${report.requests.length} request(s) that failed or answered 400 or worse`,
    );
  }
}

const MAINTAIN_ROUTES = [
  { route: "/", phone: DEFAULT_PHONE },
  { route: "/sign-in", phone: "none" },
  { route: "/catalog", phone: DEFAULT_PHONE },
  { route: "/quotations", phone: DEFAULT_PHONE },
  { route: "/sales", phone: DEFAULT_PHONE },
  { route: "/inventory", phone: DEFAULT_PHONE },
  { route: "/production", phone: DEFAULT_PHONE },
  { route: "/money", phone: DEFAULT_PHONE },
  { route: "/me", phone: DEFAULT_PHONE },
];

async function runMaintain(rest) {
  const { flags } = parseArgs(rest, "maintain");
  if (flags.has("help")) return printHelp();
  if (flags.has("dry-run")) {
    console.log(JSON.stringify({ dryRun: true, routes: MAINTAIN_ROUTES }, null, 2));
    return;
  }
  const reached = await reach();
  if (!reached.reachable) throw new ControlError(unreachableMessage());
  const results = [];
  for (const entry of MAINTAIN_ROUTES) {
    const target = resolveTarget(entry.route);
    const landed = await withScreen(target, { phone: entry.phone, click: null }, async (
      _page,
      result,
      sink,
    ) => ({
      route: target.entryPath,
      phone: entry.phone,
      url: result.url,
      screen: result.screen,
      screenSource: result.screenSource,
      pageErrors: sink.pageErrors.length,
      consoleErrors: sink.console.filter((message) => message.type === "error").length,
    }));
    results.push(landed);
  }
  const errors = results.reduce((total, result) => total + result.pageErrors, 0);
  console.log(JSON.stringify({ routes: results, pageErrors: errors }, null, 2));
  const broken = results.filter(
    (result) =>
      result.pageErrors > 0 || result.screenSource === "title" || result.screen === "unknown",
  );
  if (broken.length > 0) {
    fail(
      `${broken.length} route(s) landed on no screen or logged an error: ${broken
        .map((result) => result.route)
        .join(", ")} — a title fallback means the route refused or its loader failed`,
    );
  }
}

const [command, ...rest] = process.argv.slice(2);
const commands = {
  doctor: runDoctor,
  open: runOpen,
  snapshot: runSnapshot,
  console: runConsole,
  "network-log": runNetworkLog,
  maintain: runMaintain,
};

if (command === undefined || command === "--help" || command === "-h") {
  printHelp();
  process.exit(0);
}

const run = commands[command];
if (run === undefined) {
  console.error(`control-v3: unknown command "${command}"`);
  printHelp(process.stderr);
  process.exit(2);
}

try {
  await run(rest);
} catch (error) {
  fail(error instanceof ControlError ? error.message : `unexpected failure: ${error.message}`);
}
