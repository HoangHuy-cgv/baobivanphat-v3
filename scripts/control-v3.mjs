import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const runDir = path.join(root, ".opencode", "runs", "control-v3");
const DEV_PHONE = "0901000003";
const baseUrl = (
  process.env.CONTROL_BASE_URL ??
  process.env.VERIFY_BASE_URL ??
  "http://localhost:5173"
).replace(/\/+$/, "");

const FLOWS = {
  "sales-order-create": {
    entryPath: "/sales",
    ready: '[data-testid="sales-toolbar"]',
  },
};

class ControlError extends Error {}

function fail(message) {
  console.error(`control-v3: ${message}`);
  process.exit(1);
}

function printHelp(stream = process.stdout) {
  stream.write(`control-v3 — drive the running app through the repo's own Playwright install.

Usage
  node scripts/control-v3.mjs doctor
  node scripts/control-v3.mjs open <flow> [--dry-run]
  node scripts/control-v3.mjs snapshot <flow> [--dry-run]
  node scripts/control-v3.mjs --help

Flows
  sales-order-create   Entry screen of the sales-order draft flow (/sales).

Commands
  doctor     Probe the app and the browser, print one JSON report. Exit 0 when
             usable; exit 1 with a one-line fix on stderr when not.
  open       Navigate to the flow's entry screen. Prints JSON:
             { flow, url, screen } — screen is the accessible name landed on
             (first main h1, else the active sidebar nav label, else the title).
  snapshot   Same navigation, then writes a PNG and a JSON aria snapshot under
             .opencode/runs/control-v3/ and prints both paths.

Options
  -h, --help   Show help. After a command, shows that command's help.
  --dry-run    open and snapshot only: print the plan (target URL, sign-in,
               output paths) and exit 0 without launching a browser, signing in,
               or writing files. doctor is read-only and takes no --dry-run.

Environment
  CONTROL_BASE_URL   App URL to drive. Falls back to VERIFY_BASE_URL, then
                     http://localhost:5173. control-v3 never starts a server:
                     run pnpm dev first.

Data written
  open and snapshot sign in as dev employee ${DEV_PHONE} through
  POST /api/dev/session, which sets a session cookie and can reset that
  employee's password to the dev value. snapshot also writes its PNG and JSON.
  --dry-run skips both; doctor writes nothing.

Flows are wired in the FLOWS table at the top of this file: add one entry with
the flow id, its entryPath, and a ready selector.
`);
}

function printDoctorHelp(stream = process.stdout) {
  stream.write(`control-v3 doctor — print a JSON health report for driving the app.

Usage
  node scripts/control-v3.mjs doctor

Prints
  {
    "url": "http://localhost:5173",
    "reachable": true,
    "httpStatus": 401,
    "browser": { "name": "chromium", "available": true, "executable": "..." },
    "flows": ["sales-order-create"],
    "usable": true
  }

Exit
  0 when the URL answers and the browser is available.
  1 with a one-line fix on stderr otherwise.

Options
  -h, --help   Show this help.

doctor is read-only: it probes GET /api/access/me and the installed browser
path, so it has no data-changing path and takes no --dry-run.
`);
}

function printOpenHelp(stream = process.stdout) {
  stream.write(`control-v3 open — navigate to a flow's entry screen.

Usage
  node scripts/control-v3.mjs open <flow> [--dry-run]

Flows
  sales-order-create   Entry screen of the sales-order draft flow (/sales).

Prints
  {"flow":"sales-order-create","url":"http://localhost:5173/sales","screen":"Bán hàng"}

Behaviour
  Signs in as dev employee ${DEV_PHONE} through POST /api/dev/session, opens the
  flow's entryPath, waits for its ready marker, and reads the screen name from
  the first visible main h1, else the active sidebar nav label, else the page
  title. A redirect to /sign-in or /change-password is an error that names the fix.

Options
  --dry-run   Print the plan and exit 0: no browser, no sign-in, no writes.
  -h, --help  Show this help.

Requires
  The app already running (pnpm dev) and a seeded dev database:
  POST /api/dev/seed with the DEV_SEED_KEY from .dev.vars, as pnpm test:e2e does.
`);
}

function printSnapshotHelp(stream = process.stdout) {
  stream.write(`control-v3 snapshot — capture a flow's entry screen.

Usage
  node scripts/control-v3.mjs snapshot <flow> [--dry-run]

Flows
  sales-order-create   Entry screen of the sales-order draft flow (/sales).

Prints
  {
    "flow": "sales-order-create",
    "url": "http://localhost:5173/sales",
    "screen": "Bán hàng",
    "png": ".../.opencode/runs/control-v3/sales-order-create-<stamp>.png",
    "json": ".../.opencode/runs/control-v3/sales-order-create-<stamp>.json"
  }

Writes
  One PNG of the viewport and one JSON file holding the captured URL, the
  screen name, the viewport, and Playwright's aria snapshot tree of the page.

Options
  --dry-run   Print the target URL and planned output paths, then exit 0:
              no browser, no sign-in, no writes.
  -h, --help  Show this help.

Requires
  The app already running (pnpm dev) and a seeded dev database:
  POST /api/dev/seed with the DEV_SEED_KEY from .dev.vars, as pnpm test:e2e does.
`);
}

function parseArgs(rest, command) {
  const flags = new Set();
  const positionals = [];
  for (const arg of rest) {
    if (arg === "--dry-run") flags.add("dry-run");
    else if (arg === "--help" || arg === "-h") flags.add("help");
    else if (arg.startsWith("-")) {
      throw new ControlError(
        `unknown option "${arg}" — run "node scripts/control-v3.mjs ${command} --help"`,
      );
    } else positionals.push(arg);
  }
  return { flags, positionals };
}

function flowOf(id) {
  const known = Object.keys(FLOWS).join(", ");
  if (id === undefined) throw new ControlError(`a flow is required — known flows: ${known}`);
  const flow = FLOWS[id];
  if (flow === undefined) throw new ControlError(`unknown flow "${id}" — known flows: ${known}`);
  return flow;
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
  if (flags.has("help")) return printDoctorHelp();
  if (positionals.length > 0) {
    throw new ControlError(`doctor takes no arguments — run "node scripts/control-v3.mjs doctor --help"`);
  }
  const [reached, browser] = await Promise.all([reach(), browserStatus()]);
  const report = {
    url: baseUrl,
    reachable: reached.reachable,
    httpStatus: reached.status,
    browser,
    flows: Object.keys(FLOWS),
    usable: reached.reachable && browser.available,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!reached.reachable) fail(unreachableMessage());
  if (!browser.available) fail(browserMessage());
}

function plan(flowId, flow, extra) {
  const entry = new URL(flow.entryPath, baseUrl).href;
  return {
    dryRun: true,
    flow: flowId,
    url: entry,
    steps: [
      "launch chromium",
      `POST ${baseUrl}/api/dev/session as ${DEV_PHONE}`,
      `open ${entry} and wait for ${flow.ready}`,
      ...extra,
    ],
  };
}

async function signIn(context) {
  let response;
  try {
    response = await context.request.post(`${baseUrl}/api/dev/session`, {
      data: { phone: DEV_PHONE },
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
      `the dev database has no employee ${DEV_PHONE} — run POST /api/dev/seed with the DEV_SEED_KEY from .dev.vars (pnpm test:e2e seeds it)`,
    );
  }
  if (code === "inactive_employee") {
    throw new ControlError(
      `dev employee ${DEV_PHONE} is inactive — run POST /api/dev/seed with the DEV_SEED_KEY from .dev.vars`,
    );
  }
  throw new ControlError(
    `dev sign-in answered ${response.status()}${code === "" ? "" : ` ${code}`} — seed the dev database (POST /api/dev/seed) and run pnpm dev`,
  );
}

async function screenName(page) {
  const clean = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
  const heading = page.locator("main h1").first();
  if ((await heading.count()) > 0) {
    const name = clean(await heading.innerText());
    if (name !== "") return name;
  }
  const current = page.locator('nav a[aria-current="page"]').first();
  if ((await current.count()) > 0) {
    const name = clean(await current.innerText());
    if (name !== "") return name;
  }
  const title = clean(await page.title());
  return title === "" ? "unknown" : title;
}

async function land(page, flow) {
  const target = new URL(flow.entryPath, baseUrl).href;
  try {
    await page.goto(target, { waitUntil: "domcontentloaded" });
    await page.locator(flow.ready).first().waitFor({ state: "visible", timeout: 20000 });
  } catch {
    const pathname = new URL(page.url()).pathname;
    if (pathname === "/sign-in" || pathname === "/change-password") {
      throw new ControlError(
        `landed on ${pathname} instead of ${flow.entryPath} — the dev session did not stick; seed the dev database (POST /api/dev/seed) and run pnpm dev`,
      );
    }
    throw new ControlError(
      `the ${flow.entryPath} screen did not render at ${baseUrl} — check the pnpm dev output, then retry`,
    );
  }
  const pathname = new URL(page.url()).pathname.replace(/\/+$/, "");
  if (pathname !== flow.entryPath.replace(/\/+$/, "")) {
    throw new ControlError(
      `landed on ${pathname} instead of ${flow.entryPath} — check that the running app serves this flow`,
    );
  }
  await page.evaluate(() => document.fonts.ready);
  return { url: page.url(), screen: await screenName(page) };
}

async function withScreen(flow, run) {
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
    const context = await browser.newContext({ ...devices["Desktop Chrome"] });
    await signIn(context);
    const page = await context.newPage();
    const landed = await land(page, flow);
    return await run(page, landed);
  } finally {
    await browser.close();
  }
}

async function runOpen(rest) {
  const { flags, positionals } = parseArgs(rest, "open");
  if (flags.has("help")) return printOpenHelp();
  const flowId = positionals[0];
  const flow = flowOf(flowId);
  if (positionals.length > 1) {
    throw new ControlError(`open takes one flow, got ${positionals.length} — known flows: ${Object.keys(FLOWS).join(", ")}`);
  }
  if (flags.has("dry-run")) {
    const reached = await reach();
    if (!reached.reachable) throw new ControlError(unreachableMessage());
    console.log(JSON.stringify(plan(flowId, flow, ["print flow, url, and screen name"]), null, 2));
    return;
  }
  const landed = await withScreen(flow, async (page, result) => result);
  console.log(JSON.stringify({ flow: flowId, url: landed.url, screen: landed.screen }, null, 2));
}

async function runSnapshot(rest) {
  const { flags, positionals } = parseArgs(rest, "snapshot");
  if (flags.has("help")) return printSnapshotHelp();
  const flowId = positionals[0];
  const flow = flowOf(flowId);
  if (positionals.length > 1) {
    throw new ControlError(`snapshot takes one flow, got ${positionals.length} — known flows: ${Object.keys(FLOWS).join(", ")}`);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const pngPath = path.join(runDir, `${flowId}-${stamp}.png`);
  const jsonPath = path.join(runDir, `${flowId}-${stamp}.json`);
  if (flags.has("dry-run")) {
    const reached = await reach();
    if (!reached.reachable) throw new ControlError(unreachableMessage());
    console.log(
      JSON.stringify(
        plan(flowId, flow, [`write ${pngPath}`, `write ${jsonPath}`]),
        null,
        2,
      ),
    );
    return;
  }
  const captured = await withScreen(flow, async (page, landed) => {
    mkdirSync(runDir, { recursive: true });
    await page.screenshot({ path: pngPath });
    const aria = await page.ariaSnapshotJSON();
    const document = {
      flow: flowId,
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
      { flow: flowId, url: captured.url, screen: captured.screen, png: captured.png, json: captured.json },
      null,
      2,
    ),
  );
}

const [command, ...rest] = process.argv.slice(2);
const commands = { doctor: runDoctor, open: runOpen, snapshot: runSnapshot };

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
