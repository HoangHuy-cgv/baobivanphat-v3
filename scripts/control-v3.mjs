import path from "node:path";
import { rmSync } from "node:fs";

import {
  ControlError,
  DEFAULT_PHONE,
  parseArgs,
  printHelp,
  resolveTarget,
} from "./control-v3/cli.mjs";
import {
  DEFAULT_BASE_URL,
  baseUrl,
  browserMessage,
  browserStatus,
  checkSeeded,
  closeAllManagedBrowsers,
  exportSessionState,
  launchManagedBrowser,
  plan,
  postDevSession,
  reach,
  setBaseUrl,
  setBrowserSignalHandlerEnabled,
  shellScreens,
  unreachableMessage,
  withScreen,
} from "./control-v3/browser.mjs";
import { DEFAULT_OUT, evidenceStem, record } from "./control-v3/evidence.mjs";
import {
  LABEL_WORDING_NOTE,
  WCAG_NAVIGATION,
  WCAG_SOURCE,
  compareEntry,
} from "./control-v3/labels.mjs";
import {
  ATTENTION_LIMIT_MS,
  INP_GOOD_MS,
  INP_NEEDS_IMPROVEMENT_MS,
  MIN_REPETITIONS,
  PROGRESS_LIMIT_MS,
  THRESHOLD_SOURCES,
  checkLimits,
  inpBand,
  summarize,
} from "./control-v3/perf.mjs";
import { schemaDrift } from "./control-v3/schema.mjs";
import { resolveDatabaseName } from "./control-v3/worktree.mjs";
import {
  bootIsolatedServer,
  ensureDevSeeded,
  stopProcessTree,
} from "./lib/local-server.mjs";

const root = path.resolve(import.meta.dirname, "..");
const runDir = path.join(root, DEFAULT_OUT);
// Per-run isolated D1 state: every --isolated boot gets its own
// `.cloudflare/state-control-<runId>` directory so two parallel runs never
// share (or wipe) each other's database. The run id comes from
// CONTROL_RUN_ID / RUN_ID when set (CI), otherwise a per-process id.
const CONTROL_STATE_BASE = ".cloudflare/state-control";
const SIGNAL_EXIT_CODE = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143 };

function resolveControlRunId() {
  const fromEnv = (
    process.env.CONTROL_RUN_ID ??
    process.env.RUN_ID ??
    ""
  ).trim();
  const clean = fromEnv
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  if (clean !== "") return clean;
  return `${process.pid.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Remove only a per-run state-control-<runId> directory. The basename and
// parent checks make it impossible to touch `.cloudflare/state` (real data),
// `.cloudflare/state-e2e`, or anything outside `.cloudflare/`.
function removePerRunStateDir(resolved) {
  try {
    if (path.basename(resolved).startsWith("state-control-") === false)
      return false;
    if (path.dirname(resolved) !== path.resolve(root, ".cloudflare"))
      return false;
    rmSync(resolved, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

async function withTargetServer(options, fn) {
  const explicitEnvUrl =
    process.env.CONTROL_BASE_URL || process.env.VERIFY_BASE_URL || null;
  if (options.baseUrl !== null) {
    setBaseUrl(options.baseUrl);
    return await fn({ isolated: false });
  }
  let shouldIsolate = options.isolated || options.fresh;
  if (!shouldIsolate) {
    if (explicitEnvUrl !== null) {
      setBaseUrl(explicitEnvUrl);
      return await fn({ isolated: false });
    }
    const localReach = await reach(DEFAULT_BASE_URL);
    if (localReach.reachable) {
      setBaseUrl(DEFAULT_BASE_URL);
      return await fn({ isolated: false });
    }
    shouldIsolate = true;
  }

  let shuttingDown = false;
  let shutdownPromise = null;
  const activeChildren = new Set();
  const trackChild = (child) => {
    activeChildren.add(child);
    const release = () => activeChildren.delete(child);
    child.once("close", release);
    child.once("error", release);
    return child;
  };
  const cleanup = () => {
    if (shutdownPromise !== null) return shutdownPromise;
    const children = [...activeChildren];
    activeChildren.clear();
    shutdownPromise = Promise.allSettled([
      closeAllManagedBrowsers(),
      ...children.map((child) => stopProcessTree(child, 8000)),
    ]);
    return shutdownPromise;
  };
  const signalListeners = [];
  setBrowserSignalHandlerEnabled(false);
  for (const [signal, exitCode] of Object.entries(SIGNAL_EXIT_CODE)) {
    const listener = () => {
      shuttingDown = true;
      if (shutdownPromise !== null) return;
      cleanup().finally(() => process.exit(exitCode));
    };
    signalListeners.push([signal, listener]);
    process.on(signal, listener);
  }

  let server = null;
  const runId = resolveControlRunId();
  const stateDir = `${CONTROL_STATE_BASE}-${runId}`;
  const resolvedStateDir = path.resolve(root, stateDir);
  try {
    const tagStderr = (chunk) => {
      for (const line of String(chunk).split("\n")) {
        if (line.length > 0) process.stderr.write(`[control-server] ${line}\n`);
      }
    };
    const startPort = Number(process.env.CONTROL_PORT ?? 5175);
    server = await bootIsolatedServer({
      root,
      startPort:
        Number.isInteger(startPort) && startPort > 0 ? startPort : 5175,
      stateDir: stateDir,
      databaseName: resolveDatabaseName(),
      fresh: options.fresh,
      trackChild,
      isShuttingDown: () => shuttingDown,
      onStdout: tagStderr,
      onStderr: tagStderr,
      migrateStdio: "pipe",
      label: "control-v3",
    });
    try {
      await ensureDevSeeded(server.baseUrl, { root, phone: DEFAULT_PHONE });
    } catch (error) {
      throw new ControlError(
        error instanceof Error ? error.message : String(error),
      );
    }
    setBaseUrl(server.baseUrl);
    return await fn({ isolated: true, server });
  } finally {
    try {
      await cleanup();
    } finally {
      // The per-run state dir is disposable: remove it on every exit path so
      // parallel runs leave no stale D1 state behind. Evidence already lives
      // under .audit/ and survives this cleanup.
      removePerRunStateDir(resolvedStateDir);
      server?.child?.unref?.();
      for (const [signal, listener] of signalListeners) {
        process.off(signal, listener);
      }
      setBrowserSignalHandlerEnabled(true);
    }
  }
}

function describe(error) {
  if (error instanceof ControlError) return error.message;
  if (error instanceof Error) return `unexpected failure: ${error.message}`;
  return `unexpected failure: ${String(error)}`;
}

function outDir(options) {
  return options.out === null ? runDir : path.resolve(root, options.out);
}

function stemFor(command, target, options) {
  return evidenceStem({
    command,
    slug: target === null ? null : target.slug,
    phone: options.phone,
    viewport: options.viewportGiven ? options.viewport.name : null,
  });
}

async function runDoctor(rest) {
  const { flags, options, positionals } = parseArgs(rest, "doctor");
  if (flags.has("help")) return printHelp();
  if (positionals.length > 0) {
    throw new ControlError(
      'doctor takes no arguments — run "node scripts/control-v3.mjs --help"',
    );
  }
  return withTargetServer(options, async () => {
    const databaseName = resolveDatabaseName();
    const [reached, browser] = await Promise.all([
      reach(baseUrl),
      browserStatus(),
    ]);
    const schema = reached.reachable
      ? await schemaDrift(baseUrl, databaseName)
      : { databaseId: null, applied: 0, pending: [] };
    const seeded =
      reached.reachable && schema.pending.length === 0
        ? await checkSeeded(baseUrl, DEFAULT_PHONE)
        : false;
    const report = {
      url: baseUrl,
      databaseName,
      reachable: reached.reachable,
      httpStatus: reached.status,
      browser,
      schema,
      seeded,
      usable:
        reached.reachable &&
        browser.available &&
        schema.pending.length === 0 &&
        seeded,
    };
    console.log(JSON.stringify(report, null, 2));
    if (!reached.reachable) throw new ControlError(unreachableMessage());
    if (!browser.available) throw new ControlError(browserMessage());
    if (schema.pending.length > 0) {
      throw new ControlError(
        `the database is ${schema.pending.length} migration(s) behind drizzle/: ${schema.pending.join(", ")} — run "node scripts/db-migrate.mjs", because every screen reading those columns fails to load`,
      );
    }
    if (!seeded) {
      throw new ControlError(
        `the dev database has no employee ${DEFAULT_PHONE} — run POST /api/dev/seed with DEV_SEED_KEY from .dev.vars, or pass --isolated`,
      );
    }
  });
}

async function runOpen(rest) {
  const { flags, options, positionals } = parseArgs(rest, "open");
  if (flags.has("help")) return printHelp();
  if (options.before)
    throw new ControlError(
      "--before is only valid with snapshot plus an action (--click, --fill, --select, --press)",
    );
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    console.log(
      JSON.stringify(
        plan(target, options, ["print route, url, and screen name"]),
        null,
        2,
      ),
    );
    return;
  }
  return withTargetServer(options, async () => {
    const landed = await withScreen(
      target,
      options,
      async (_page, result) => result,
    );
    console.log(
      JSON.stringify({ route: target.entryPath, ...landed }, null, 2),
    );
  });
}

async function runSnapshot(rest) {
  const { flags, options, positionals } = parseArgs(rest, "snapshot");
  if (flags.has("help")) return printHelp();
  if (options.before && options.actions.length === 0) {
    throw new ControlError(
      "--before requires --click or another action (--fill, --select, --press): the pair is before-action and after-action",
    );
  }
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    return record({
      dir: outDir(options),
      stem: stemFor("snapshot", target, options),
      dryRun: true,
      plan: plan(target, options, [
        "collect the ARIA snapshot",
        "capture the screenshot",
      ]),
      summary: {
        route: target.entryPath,
        url: new URL(target.entryPath, baseUrl).href,
      },
      run: async () => ({ report: {}, code: 0 }),
    });
  }
  return withTargetServer(options, async () =>
    record({
      dir: outDir(options),
      stem: stemFor("snapshot", target, options),
      dryRun: false,
      plan: null,
      summary: {
        route: target.entryPath,
        url: new URL(target.entryPath, baseUrl).href,
      },
      run: async ({ files }) => {
        const beforePng = options.before
          ? files.png.replace(/\.png$/, ".before.png")
          : null;
        const captured = await withScreen(
          target,
          { ...options, beforePath: beforePng },
          async (page, landed) => {
            await page.screenshot({ path: files.png });
            const aria = await page.ariaSnapshotJSON();
            return {
              route: target.entryPath,
              ...landed,
              capturedAt: new Date().toISOString(),
              viewport: page.viewportSize(),
              aria,
            };
          },
        );
        return {
          report: {
            ...captured,
            png: files.png,
            json: files.json,
            ...(beforePng === null ? {} : { beforePng }),
          },
          code: 0,
        };
      },
    }),
  );
}

async function runConsole(rest) {
  const { flags, options, positionals } = parseArgs(rest, "console");
  if (flags.has("help")) return printHelp();
  if (options.before)
    throw new ControlError(
      "--before is only valid with snapshot plus an action (--click, --fill, --select, --press)",
    );
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    return record({
      dir: outDir(options),
      stem: stemFor("console", target, options),
      dryRun: true,
      plan: plan(target, options, [
        "collect console messages",
        "collect page errors",
      ]),
      summary: {
        route: target.entryPath,
        url: new URL(target.entryPath, baseUrl).href,
      },
      run: async () => ({ report: {}, code: 0 }),
    });
  }
  return withTargetServer(options, async () =>
    record({
      dir: outDir(options),
      stem: stemFor("console", target, options),
      dryRun: false,
      plan: null,
      summary: {
        route: target.entryPath,
        url: new URL(target.entryPath, baseUrl).href,
      },
      run: async ({ summary }) => {
        const report = await withScreen(
          target,
          options,
          async (_page, landed, sink) => ({
            route: target.entryPath,
            url: landed.url,
            screen: landed.screen,
            screenSource: landed.screenSource,
            heading: landed.heading,
            auth: landed.auth,
            messages: sink.console,
            pageErrors: sink.pageErrors,
          }),
        );
        const errors = report.messages.filter(
          (message) => message.type === "error",
        ).length;
        const failed = errors > 0 || report.pageErrors.length > 0;
        return {
          report,
          code: failed ? 1 : 0,
          reason: failed
            ? `${summary.route} logged ${errors} console error(s) and ${report.pageErrors.length} page error(s) — a correct screenshot is not a correct screen`
            : undefined,
        };
      },
    }),
  );
}

async function runNetworkLog(rest) {
  const { flags, options, positionals } = parseArgs(rest, "network-log");
  if (flags.has("help")) return printHelp();
  if (options.before)
    throw new ControlError(
      "--before is only valid with snapshot plus an action (--click, --fill, --select, --press)",
    );
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    return record({
      dir: outDir(options),
      stem: stemFor("network-log", target, options),
      dryRun: true,
      plan: plan(target, options, ["collect failed and 4xx/5xx requests"]),
      summary: {
        route: target.entryPath,
        url: new URL(target.entryPath, baseUrl).href,
      },
      run: async () => ({ report: {}, code: 0 }),
    });
  }
  return withTargetServer(options, async () =>
    record({
      dir: outDir(options),
      stem: stemFor("network-log", target, options),
      dryRun: false,
      plan: null,
      summary: {
        route: target.entryPath,
        url: new URL(target.entryPath, baseUrl).href,
      },
      run: async ({ summary }) => {
        const report = await withScreen(
          target,
          options,
          async (_page, landed, sink) => ({
            route: target.entryPath,
            url: landed.url,
            screen: landed.screen,
            screenSource: landed.screenSource,
            heading: landed.heading,
            auth: landed.auth,
            requests: sink.requests,
          }),
        );
        const failed = report.requests.length > 0;
        return {
          report,
          code: failed ? 1 : 0,
          reason: failed
            ? `${summary.route} made ${report.requests.length} request(s) that failed or answered 400 or worse`
            : undefined,
        };
      },
    }),
  );
}

const MAINTAIN_ANCHORS = [
  { route: "/", phone: DEFAULT_PHONE, screen: null, label: "home" },
  { route: "/sign-in", phone: "none", screen: null, label: "sign in" },
];

async function runMaintain(rest) {
  const { flags, options } = parseArgs(rest, "maintain");
  if (flags.has("help")) return printHelp();
  if (
    options.before ||
    options.expectScreen !== null ||
    options.expectHeading !== null ||
    options.expectText.length > 0 ||
    options.expectNoText.length > 0
  ) {
    throw new ControlError(
      "maintain takes no --before or --expect-* options; use open or snapshot",
    );
  }
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          discovery: "the sidebar links of the signed-in account",
          anchors: MAINTAIN_ANCHORS,
        },
        null,
        2,
      ),
    );
    return;
  }
  return withTargetServer(options, async () => {
    const reached = await reach();
    if (!reached.reachable) throw new ControlError(unreachableMessage());
    const offered = await withScreen(
      resolveTarget("/"),
      {
        phone: options.phone,
        click: null,
        actions: [],
        viewport: options.viewport,
        allowEmpty: true,
      },
      async (page) => shellScreens(page),
    );
    const home = MAINTAIN_ANCHORS.filter((entry) => entry.route === "/");
    const listed = offered
      .filter((entry) => entry.route !== "/" && entry.route !== "/sign-in")
      .map((entry) => ({ ...entry, phone: options.phone }));
    const entries = [
      ...home,
      ...listed,
      ...MAINTAIN_ANCHORS.filter((entry) => entry.route === "/sign-in"),
    ];
    if (listed.length === 0) {
      throw new ControlError(
        `the shell offered no screen to the account ${options.phone} — a maintain run that drives nothing is worse than no run`,
      );
    }
    const results = [];
    for (const entry of entries) {
      const target = resolveTarget(entry.route);
      const landed = await withScreen(
        target,
        {
          phone: entry.phone,
          click: null,
          actions: [],
          viewport: options.viewport,
          allowEmpty: true,
        },
        async (_page, result, sink) => ({
          route: target.entryPath,
          phone: entry.phone,
          declared: entry.label,
          url: result.url,
          screen: result.screen,
          screenSource: result.screenSource,
          pageErrors: sink.pageErrors.length,
          consoleErrors: sink.console.filter(
            (message) => message.type === "error",
          ).length,
        }),
      );
      results.push(landed);
    }
    const errors = results.reduce(
      (total, result) => total + result.pageErrors,
      0,
    );
    console.log(
      JSON.stringify({ routes: results, pageErrors: errors }, null, 2),
    );
    const broken = results.filter(
      (result) =>
        result.pageErrors > 0 ||
        result.screenSource === "title" ||
        result.screen === "unknown",
    );
    if (broken.length > 0) {
      throw new ControlError(
        `${broken.length} screen(s) the shell offers landed on no screen or logged an error: ${broken
          .map((result) => result.route)
          .join(
            ", ",
          )} — a title fallback means the route refused or its loader failed`,
      );
    }
  });
}

async function runSession(rest) {
  const { flags, options, positionals } = parseArgs(rest, "session");
  if (flags.has("help")) return printHelp();
  if (
    options.before ||
    options.expectScreen !== null ||
    options.expectHeading !== null ||
    options.expectText.length > 0 ||
    options.expectNoText.length > 0
  ) {
    throw new ControlError(
      "session takes no --before or --expect-* options; use open or snapshot",
    );
  }
  if (positionals.length > 0) {
    throw new ControlError(
      'session takes no positional arguments — run "node scripts/control-v3.mjs --help"',
    );
  }
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    return record({
      dir: outDir(options),
      stem: stemFor("session", null, options),
      dryRun: true,
      plan: {
        dryRun: true,
        phone: options.phone,
        url: baseUrl,
        steps: [
          options.phone === "none"
            ? "anonymous storageState"
            : `POST ${baseUrl}/api/dev/session as ${options.phone}`,
        ],
      },
      summary: { phone: options.phone, url: baseUrl },
      run: async () => ({ report: {}, code: 0 }),
    });
  }
  return withTargetServer(options, async () =>
    record({
      dir: outDir(options),
      stem: stemFor("session", null, options),
      dryRun: false,
      plan: null,
      summary: { phone: options.phone, url: baseUrl },
      run: async ({ files }) => {
        const exported = await exportSessionState(options.phone, files.json);
        return { report: exported, code: 0, keepsJson: true };
      },
    }),
  );
}

async function runLabels(rest) {
  const { flags, options } = parseArgs(rest, "labels");
  if (flags.has("help")) return printHelp();
  if (
    options.before ||
    options.expectScreen !== null ||
    options.expectHeading !== null ||
    options.expectText.length > 0 ||
    options.expectNoText.length > 0 ||
    options.click !== null ||
    options.actions.length > 0
  ) {
    throw new ControlError(
      "labels takes no --before, --expect-*, or form verbs; it compares every sidebar label itself",
    );
  }
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          phone: options.phone,
          url: baseUrl,
          steps: [
            "launch chromium",
            `POST ${baseUrl}/api/dev/session as ${options.phone}`,
            "read the sidebar links of the signed-in account",
            "open every sidebar destination and compare its declared label to the landed screen and heading",
          ],
          wcag: WCAG_NAVIGATION,
          wcagSource: WCAG_SOURCE,
          advisory: LABEL_WORDING_NOTE,
        },
        null,
        2,
      ),
    );
    return;
  }
  return withTargetServer(options, async () => {
    const reached = await reach();
    if (!reached.reachable) throw new ControlError(unreachableMessage());
    const offered = await withScreen(
      resolveTarget("/"),
      {
        phone: options.phone,
        click: null,
        actions: [],
        viewport: options.viewport,
        allowEmpty: true,
      },
      async (page) => shellScreens(page),
    );
    const listed = offered.filter(
      (entry) => entry.route !== "/" && entry.route !== "/sign-in",
    );
    if (listed.length === 0) {
      throw new ControlError(
        `the shell offered no screen to the account ${options.phone} — a labels run that checks nothing is worse than no run`,
      );
    }
    if (
      options.simulateMismatch !== null &&
      !listed.some((entry) => entry.route === options.simulateMismatch)
    ) {
      throw new ControlError(
        `--simulate-mismatch ${options.simulateMismatch} names no sidebar destination the shell offers`,
      );
    }
    const FAULT_LABEL = "Nhãn sai cố ý";
    const results = [];
    for (const entry of listed) {
      const target = resolveTarget(entry.route);
      const declared =
        options.simulateMismatch === entry.route ? FAULT_LABEL : entry.label;
      const landed = await withScreen(
        target,
        {
          phone: options.phone,
          click: null,
          actions: [],
          viewport: options.viewport,
          allowEmpty: true,
        },
        async (_page, result, sink) => ({
          route: target.entryPath,
          declared,
          url: result.url,
          screen: result.screen,
          screenSource: result.screenSource,
          heading: result.heading,
          pageErrors: sink.pageErrors.length,
          consoleErrors: sink.console.filter(
            (message) => message.type === "error",
          ).length,
        }),
      );
      results.push(compareEntry(landed));
    }
    const broken = results.filter(
      (result) =>
        result.pageErrors > 0 ||
        result.screenSource === "title" ||
        result.screen === "unknown",
    );
    const mismatched = results.filter((result) => !result.match);
    return record({
      dir: outDir(options),
      stem: stemFor("labels", null, options),
      dryRun: false,
      plan: null,
      summary: { phone: options.phone, url: baseUrl },
      run: async () => {
        const report = {
          phone: options.phone,
          url: baseUrl,
          routes: results,
          mismatched: mismatched.map((result) => result.route),
          pageErrors: results.reduce(
            (total, result) => total + result.pageErrors,
            0,
          ),
          anchors: "not checked: / and /sign-in carry no sidebar label",
          wcag: WCAG_NAVIGATION,
          wcagSource: WCAG_SOURCE,
          advisory: LABEL_WORDING_NOTE,
          simulatedMismatch: options.simulateMismatch,
        };
        const failed = mismatched.length > 0 || broken.length > 0;
        return {
          report,
          code: failed ? 1 : 0,
          reason: failed
            ? `${mismatched.length} sidebar label(s) land on another screen (${mismatched.map((result) => result.route).join(", ") || "none"}) and ${broken.length} screen(s) land on no recognisable screen`
            : undefined,
        };
      },
    });
  });
}

const MEASURE_INTERACTIONS = ["sales-confirm", "production-board"];
const POLL_MS = 100;

async function apiJson(request, method, urlPath, body) {
  const response = await request.fetch(`${baseUrl}${urlPath}`, {
    method,
    data: body,
    failOnStatusCode: false,
    headers: { "content-type": "application/json" },
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status(), data };
}

function needStatus(reply, want, what) {
  if (reply.status !== want) {
    const code =
      typeof reply.data.error === "string" ? ` ${reply.data.error}` : "";
    throw new ControlError(
      `measure setup: ${what} answered ${reply.status}${code}, want ${want}`,
    );
  }
  return reply.data;
}

async function setupMeasureOrders(request, count) {
  const stamp = Date.now();
  const roster = needStatus(
    await apiJson(request, "GET", "/api/access/employees", undefined),
    200,
    "employees",
  );
  const seller = (roster.employees ?? []).find(
    (entry) => entry.phone === "0901000004",
  );
  if (!seller)
    throw new ControlError(
      "measure setup: sales employee 0901000004 not found after seed",
    );
  const materialName = `Vật liệu đo ${stamp}`;
  const material = needStatus(
    await apiJson(request, "POST", "/api/catalog/materials", {
      name: materialName,
    }),
    201,
    "material create",
  ).material;
  const product = needStatus(
    await apiJson(request, "POST", "/api/catalog/products", {
      name: `Túi NGCS đo ${stamp}`,
      productGroup: "tui_ngcs",
      printType: "silk_screen",
      pouchStyle: "stand_up_pouch",
      sealType: "back_center",
      closure: "spout",
      features: [],
      handleType: "none",
      lengthMm: "240",
      widthMm: "160",
      thicknessMic: "60",
      bottomGussetMm: "40",
      sizeClass: "large",
      colour: "red",
      sellingPrice: "9400",
    }),
    201,
    "product create",
  ).product;
  needStatus(
    await apiJson(request, "POST", `/api/catalog/products/${product.id}/bom`, {
      lines: [{ materialId: material.id, quantity: "1" }],
    }),
    200,
    "BOM save",
  );
  const partner = needStatus(
    await apiJson(request, "POST", "/api/catalog/partners", {
      name: `Khách đo ${stamp}`,
      brands: ["Đo"],
      roles: ["customer"],
      customerPaymentMode: "postpaid",
      salespersonId: seller.id,
    }),
    201,
    "partner create",
  ).partner;
  const orderIds = [];
  for (let index = 0; index < count; index += 1) {
    const created = needStatus(
      await apiJson(request, "POST", "/api/sales/orders", {
        customerId: partner.id,
        brand: "Đo",
        orderType: "new_print",
        designFileKey: `design/do-${stamp}-${index}.png`,
        lines: [
          {
            productId: product.id,
            quantity: 1000,
            unitPrice: 9400,
            designFileKey: `design/do-${stamp}-${index}.png`,
          },
        ],
      }),
      201,
      `order create ${index + 1}/${count}`,
    ).order;
    orderIds.push(created.id);
  }
  return orderIds;
}

async function observeProgress(page) {
  return page
    .evaluate(() => {
      if (
        document.querySelector(
          '[role="progressbar"], [aria-busy="true"], .spinner, .loading, .skeleton',
        )
      ) {
        return true;
      }
      return false;
    })
    .catch(() => false);
}

// Poll-based timing: 100 ms quantization, documented in the report.
async function timeSalesConfirm(context, orderId) {
  const page = await context.newPage();
  try {
    await page.goto(`${baseUrl}/sales?open=${orderId}`, {
      waitUntil: "domcontentloaded",
    });
    const confirm = page.getByTestId("sales-confirm");
    await confirm.waitFor({ state: "visible", timeout: 30000 });
    const pill = page.getByTestId("sales-view-pill");
    await confirm.click();
    const started = performance.now();
    let progressObserved = false;
    for (;;) {
      const text = await pill.innerText().catch(() => "");
      if (text.replace(/\s+/g, " ").trim() === "Đã chốt") break;
      if (await observeProgress(page)) progressObserved = true;
      if (performance.now() - started > 30000) {
        throw new ControlError(
          `measure: confirm on ${orderId} never landed on Đã chốt within 30 s`,
        );
      }
      await page.waitForTimeout(POLL_MS);
    }
    const ms = Math.round(performance.now() - started);
    return { ms, progressObserved };
  } finally {
    await page.close();
  }
}

async function timeBoardLoad(context) {
  const page = await context.newPage();
  try {
    const started = performance.now();
    await page.goto(`${baseUrl}/production`, { waitUntil: "domcontentloaded" });
    const board = page.getByTestId("production-board");
    let progressObserved = false;
    for (;;) {
      if (
        (await board.count()) > 0 &&
        (await board
          .first()
          .isVisible()
          .catch(() => false))
      )
        break;
      if (await observeProgress(page)) progressObserved = true;
      if (performance.now() - started > 30000) {
        throw new ControlError(
          "measure: /production never showed its board within 30 s",
        );
      }
      await page.waitForTimeout(POLL_MS);
    }
    const ms = Math.round(performance.now() - started);
    return { ms, progressObserved };
  } finally {
    await page.close();
  }
}

function reportInteraction(name, samples, progressFlags, what) {
  const values = samples.map((sample) => sample.ms);
  const summary = summarize(values);
  const slowWithoutProgress = samples.filter(
    (sample) => sample.ms > PROGRESS_LIMIT_MS && !sample.progressObserved,
  );
  return {
    what,
    unit: "ms",
    quantizationMs: POLL_MS,
    samples: values,
    ...summary,
    band: inpBand(summary.p75),
    overOneSecondWithoutProgress: slowWithoutProgress.length,
    progressObserved: progressFlags,
  };
}

async function runMeasure(rest) {
  const { flags, options } = parseArgs(rest, "measure");
  if (flags.has("help")) return printHelp();
  if (
    options.before ||
    options.expectScreen !== null ||
    options.expectHeading !== null ||
    options.expectText.length > 0 ||
    options.expectNoText.length > 0 ||
    options.click !== null ||
    options.actions.length > 0
  ) {
    throw new ControlError(
      "measure takes no --before, --expect-*, or form verbs; it drives its own interactions",
    );
  }
  const wanted =
    options.interactions === null
      ? MEASURE_INTERACTIONS
      : options.interactions.split(",");
  const unknown = wanted.filter((name) => !MEASURE_INTERACTIONS.includes(name));
  if (wanted.length === 0 || unknown.length > 0) {
    throw new ControlError(
      `--interactions names ${wanted.length === 0 ? "nothing" : unknown.join(", ")} — pick from ${MEASURE_INTERACTIONS.join(", ")}`,
    );
  }
  const repetitions = options.repetitions ?? MIN_REPETITIONS;
  if (!Number.isInteger(repetitions) || repetitions < MIN_REPETITIONS) {
    throw new ControlError(
      `measure needs --repetitions ${MIN_REPETITIONS} or more; a percentile over fewer runs is noise`,
    );
  }
  if (flags.has("dry-run")) {
    if (options.baseUrl !== null) setBaseUrl(options.baseUrl);
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          phone: options.phone,
          url: baseUrl,
          interactions: wanted,
          repetitions,
          steps: [
            "launch chromium",
            `POST ${baseUrl}/api/dev/session as ${options.phone}`,
            ...(wanted.includes("sales-confirm")
              ? [
                  `create ${repetitions} postpaid draft orders through the API on seeded data`,
                ]
              : []),
            ...wanted.map((name) =>
              name === "sales-confirm"
                ? `time ${repetitions} × click Chốt đơn → pill Đã chốt`
                : `time ${repetitions} × open /production → board visible`,
            ),
          ],
          thresholds: {
            inpGoodMs: INP_GOOD_MS,
            inpNeedsImprovementMs: INP_NEEDS_IMPROVEMENT_MS,
            progressMs: PROGRESS_LIMIT_MS,
            attentionMs: ATTENTION_LIMIT_MS,
          },
          sources: THRESHOLD_SOURCES,
        },
        null,
        2,
      ),
    );
    return;
  }
  return withTargetServer(options, async () => {
    const reached = await reach();
    if (!reached.reachable) throw new ControlError(unreachableMessage());
    const { devices } = await import("@playwright/test");
    const managed = await launchManagedBrowser();
    const { browser } = managed;
    try {
      const viewport = options.viewport ?? {
        name: "desktop",
        width: 1920,
        height: 1080,
      };
      const context = await browser.newContext({
        ...devices["Desktop Chrome"],
        viewport: { width: viewport.width, height: viewport.height },
      });
      await postDevSession(context.request, options.phone);
      let orderIds = [];
      if (wanted.includes("sales-confirm")) {
        orderIds = await setupMeasureOrders(context.request, repetitions);
      }
      const interactions = {};
      if (wanted.includes("sales-confirm")) {
        const samples = [];
        for (const orderId of orderIds) {
          samples.push(await timeSalesConfirm(context, orderId));
        }
        interactions["sales-confirm"] = reportInteraction(
          "sales-confirm",
          samples,
          samples.filter((sample) => sample.progressObserved).length,
          "click Chốt đơn → pill Đã chốt visible (API round-trip plus React re-render)",
        );
      }
      if (wanted.includes("production-board")) {
        const samples = [];
        for (let index = 0; index < repetitions; index += 1) {
          samples.push(await timeBoardLoad(context));
        }
        interactions["production-board"] = reportInteraction(
          "production-board",
          samples,
          samples.filter((sample) => sample.progressObserved).length,
          "open /production → board visible (loader plus fetch plus render)",
        );
      }
      await context.close();
      return record({
        dir: outDir(options),
        stem: stemFor("measure", null, options),
        dryRun: false,
        plan: null,
        summary: {
          phone: options.phone,
          url: baseUrl,
          interactions: wanted,
          repetitions,
        },
        run: async () => {
          const attention = checkLimits(
            Object.values(interactions).flatMap((entry) => entry.samples),
          );
          const slow = Object.values(interactions).reduce(
            (total, entry) => total + entry.overOneSecondWithoutProgress,
            0,
          );
          const report = {
            phone: options.phone,
            url: baseUrl,
            repetitions,
            interactions,
            thresholds: {
              inpGoodMs: INP_GOOD_MS,
              inpNeedsImprovementMs: INP_NEEDS_IMPROVEMENT_MS,
              progressMs: PROGRESS_LIMIT_MS,
              attentionMs: ATTENTION_LIMIT_MS,
            },
            sources: THRESHOLD_SOURCES,
            note: "Lab numbers from one PC (100 ms poll quantization), not field CrUX data. Bands categorize; only the NN/g limits fail a run.",
            limits: {
              overOneSecondWithoutProgress: slow,
              overTenSeconds: attention.overAttention,
            },
          };
          const failed = slow > 0 || attention.overAttention > 0;
          return {
            report,
            code: failed ? 1 : 0,
            reason: failed
              ? `${slow} sample(s) past ${PROGRESS_LIMIT_MS} ms with no visible progress state and ${attention.overAttention} past ${ATTENTION_LIMIT_MS} ms`
              : undefined,
          };
        },
      });
    } finally {
      await managed.close();
    }
  });
}

const [command, ...rest] = process.argv.slice(2);
const commands = {
  doctor: runDoctor,
  open: runOpen,
  snapshot: runSnapshot,
  console: runConsole,
  "network-log": runNetworkLog,
  maintain: runMaintain,
  labels: runLabels,
  measure: runMeasure,
  session: runSession,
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
  process.exitCode = (await run(rest)) ?? 0;
} catch (error) {
  console.error(`control-v3: ${describe(error)}`);
  process.exitCode = 1;
}
