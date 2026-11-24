import path from "node:path";

import {
  ControlError,
  DEFAULT_PHONE,
  parseArgs,
  printHelp,
  resolveTarget,
} from "./control-v3/cli.mjs";
import {
  baseUrl,
  browserMessage,
  browserStatus, exportSessionState,
  plan,
  reach,
  shellScreens,
  unreachableMessage,
  withScreen,
} from "./control-v3/browser.mjs";
import { DEFAULT_OUT, evidenceStem, record } from "./control-v3/evidence.mjs";
import { schemaDrift } from "./control-v3/schema.mjs";
import { resolveDatabaseName } from "./control-v3/worktree.mjs";

const root = path.resolve(import.meta.dirname, "..");
const runDir = path.join(root, DEFAULT_OUT);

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
  const { flags, positionals } = parseArgs(rest, "doctor");
  if (flags.has("help")) return printHelp();
  if (positionals.length > 0) {
    throw new ControlError('doctor takes no arguments — run "node scripts/control-v3.mjs --help"');
  }
  const [reached, browser] = await Promise.all([reach(), browserStatus()]);
  const schema = reached.reachable
    ? await schemaDrift(baseUrl)
    : { databaseId: null, applied: 0, pending: [], missing: [] };
  const report = {
    url: baseUrl,
    databaseName: resolveDatabaseName(),
    reachable: reached.reachable,
    httpStatus: reached.status,
    browser,
    schema,
    usable:
      reached.reachable && browser.available && schema.pending.length === 0 && schema.missing.length === 0,
  };
  console.log(JSON.stringify(report, null, 2));
  if (!reached.reachable) throw new ControlError(unreachableMessage());
  if (!browser.available) throw new ControlError(browserMessage());
  if (schema.pending.length > 0) {
    throw new ControlError(
      `the database is ${schema.pending.length} migration(s) behind drizzle/: ${schema.pending.join(", ")} — run "node scripts/db-migrate.mjs", because every screen reading those columns fails to load`,
    );
  }
  if (schema.missing.length > 0) {
    throw new ControlError(
      `the running database is missing ${schema.missing.length} column(s) that src/modules/*/schema.ts reads: ${schema.missing.join(", ")} — src/modules/*/schema.ts is the contract, and a migration already marked applied will not add them, so these screens cannot load until the database has every column the schema reads`,
    );
  }
}

async function runOpen(rest) {
  const { flags, options, positionals } = parseArgs(rest, "open");
  if (flags.has("help")) return printHelp();
  if (options.before) throw new ControlError("--before is only valid with snapshot --click");
  const target = resolveTarget(positionals[0]);
  if (flags.has("dry-run")) {
    console.log(JSON.stringify(plan(target, options, ["print route, url, and screen name"]), null, 2));
    return;
  }
  const landed = await withScreen(target, options, async (_page, result) => result);
  console.log(JSON.stringify({ route: target.entryPath, ...landed }, null, 2));
}

async function runSnapshot(rest) {
  const { flags, options, positionals } = parseArgs(rest, "snapshot");
  if (flags.has("help")) return printHelp();
  if (options.before && !options.click) {
    throw new ControlError("--before requires --click: the pair is before-click and after-click");
  }
  const target = resolveTarget(positionals[0]);
  return record({
    dir: outDir(options),
    stem: stemFor("snapshot", target, options),
    dryRun: flags.has("dry-run"),
    plan: plan(target, options, ["collect the ARIA snapshot", "capture the screenshot"]),
    summary: { route: target.entryPath, url: new URL(target.entryPath, baseUrl).href },
    run: async ({ files }) => {
      const beforePng = options.before ? files.png.replace(/\.png$/, ".before.png") : null;
      const captured = await withScreen(target, { ...options, beforePath: beforePng }, async (page, landed) => {
        await page.screenshot({ path: files.png });
        const aria = await page.ariaSnapshotJSON();
        return {
          route: target.entryPath,
          ...landed,
          capturedAt: new Date().toISOString(),
          viewport: page.viewportSize(),
          aria,
        };
      });
      return {
        report: { ...captured, png: files.png, json: files.json, ...(beforePng === null ? {} : { beforePng }) },
        code: 0,
      };
    },
  });
}

async function runConsole(rest) {
  const { flags, options, positionals } = parseArgs(rest, "console");
  if (flags.has("help")) return printHelp();
  if (options.before) throw new ControlError("--before is only valid with snapshot --click");
  const target = resolveTarget(positionals[0]);
  return record({
    dir: outDir(options),
    stem: stemFor("console", target, options),
    dryRun: flags.has("dry-run"),
    plan: plan(target, options, ["collect console messages", "collect page errors"]),
    summary: { route: target.entryPath, url: new URL(target.entryPath, baseUrl).href },
    run: async ({ summary }) => {
      const report = await withScreen(target, options, async (_page, landed, sink) => ({
        route: target.entryPath,
        url: landed.url,
        screen: landed.screen,
        screenSource: landed.screenSource,
        heading: landed.heading,
        auth: landed.auth,
        messages: sink.console,
        pageErrors: sink.pageErrors,
      }));
      const errors = report.messages.filter((message) => message.type === "error").length;
      const failed = errors > 0 || report.pageErrors.length > 0;
      return {
        report,
        code: failed ? 1 : 0,
        reason: failed
          ? `${summary.route} logged ${errors} console error(s) and ${report.pageErrors.length} page error(s) — a correct screenshot is not a correct screen`
          : undefined,
      };
    },
  });
}

async function runNetworkLog(rest) {
  const { flags, options, positionals } = parseArgs(rest, "network-log");
  if (flags.has("help")) return printHelp();
  if (options.before) throw new ControlError("--before is only valid with snapshot --click");
  const target = resolveTarget(positionals[0]);
  return record({
    dir: outDir(options),
    stem: stemFor("network-log", target, options),
    dryRun: flags.has("dry-run"),
    plan: plan(target, options, ["collect failed and 4xx/5xx requests"]),
    summary: { route: target.entryPath, url: new URL(target.entryPath, baseUrl).href },
    run: async ({ summary }) => {
      const report = await withScreen(target, options, async (_page, landed, sink) => ({
        route: target.entryPath,
        url: landed.url,
        screen: landed.screen,
        screenSource: landed.screenSource,
        heading: landed.heading,
        auth: landed.auth,
        requests: sink.requests,
      }));
      const failed = report.requests.length > 0;
      return {
        report,
        code: failed ? 1 : 0,
        reason: failed
          ? `${summary.route} made ${report.requests.length} request(s) that failed or answered 400 or worse`
          : undefined,
      };
    },
  });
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
    throw new ControlError("maintain takes no --before or --expect-* options; use open or snapshot");
  }
  if (flags.has("dry-run")) {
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
  const reached = await reach();
  if (!reached.reachable) throw new ControlError(unreachableMessage());
  const offered = await withScreen(
    resolveTarget("/"),
    { phone: options.phone, click: null, viewport: options.viewport },
    async (page) => shellScreens(page),
  );
  const home = MAINTAIN_ANCHORS.filter((entry) => entry.route === "/");
  const listed = offered
    .filter((entry) => entry.route !== "/" && entry.route !== "/sign-in")
    .map((entry) => ({ ...entry, phone: options.phone }));
  const entries = [...home, ...listed, ...MAINTAIN_ANCHORS.filter((entry) => entry.route === "/sign-in")];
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
      { phone: entry.phone, click: null, viewport: options.viewport },
      async (
      _page,
      result,
      sink,
    ) => ({
      route: target.entryPath,
      phone: entry.phone,
      declared: entry.label,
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
    throw new ControlError(
      `${broken.length} screen(s) the shell offers landed on no screen or logged an error: ${broken
        .map((result) => result.route)
        .join(", ")} — a title fallback means the route refused or its loader failed`,
    );
  }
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
    throw new ControlError("session takes no --before or --expect-* options; use open or snapshot");
  }
  if (positionals.length > 0) {
    throw new ControlError('session takes no positional arguments — run "node scripts/control-v3.mjs --help"');
  }
  return record({
    dir: outDir(options),
    stem: stemFor("session", null, options),
    dryRun: flags.has("dry-run"),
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
    run: async ({ files }) => {
      const exported = await exportSessionState(options.phone, files.json);
      return { report: exported, code: 0, keepsJson: true };
    },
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
