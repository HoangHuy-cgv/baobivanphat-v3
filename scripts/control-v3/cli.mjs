import { DEFAULT_OUT } from "./evidence.mjs";

const ROUTE_ALIASES = {
  "sign-in": "/sign-in",
  catalog: "/catalog",
  quotations: "/quotations",
  sales: "/sales",
  "sales-order-create": "/sales",
  money: "/money",
  purchase: "/purchase",
  production: "/production",
  blowing: "/blowing",
  inventory: "/inventory",
  me: "/me",
};

export const DEFAULT_PHONE = "0901000003";

export const VIEWPORT_PRESETS = {
  desktop: { name: "desktop", width: 1920, height: 1080 },
  mobile: { name: "mobile", width: 390, height: 844 },
};

function parseViewport(value) {
  const preset = VIEWPORT_PRESETS[value];
  if (preset) return preset;
  const match = value.match(/^(\d+)x(\d+)$/i);
  if (match) {
    const width = Number(match[1]);
    const height = Number(match[2]);
    if (width >= 200 && height >= 200) return { name: `${width}x${height}`, width, height };
  }
  throw new ControlError('--viewport must be "desktop", "mobile", or "<width>x<height>" (min 200x200)');
}

export class ControlError extends Error {}

export function resolveTarget(target) {
  if (!target) {
    throw new ControlError(
      'a route path or screen name is required (e.g. "/sales", "/catalog", "/sign-in")',
    );
  }
  const entryPath = target.startsWith("/") ? target : (ROUTE_ALIASES[target] ?? `/${target}`);
  const slug = target.replace(/^\/+/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "home";
  return { slug, entryPath };
}

export function printHelp(stream = process.stdout) {
  stream.write(`control-v3: drive the running app through the repo's Playwright install.

Usage
  node scripts/control-v3.mjs doctor
  node scripts/control-v3.mjs open <route> [--phone <phone>] [--expect-screen <name>] [--expect-heading <text>] [--expect-text <text>] [--expect-no-text <text>] [--viewport <preset|WxH>] [--dry-run]
  node scripts/control-v3.mjs snapshot <route> [--phone <phone>] [--click <testid>] [--before] [--expect-screen <name>] [--expect-heading <text>] [--expect-text <text>] [--expect-no-text <text>] [--viewport <preset|WxH>] [--out <dir>] [--dry-run]
  node scripts/control-v3.mjs console <route> [--phone <phone>] [--click <testid>] [--expect-screen <name>] [--expect-heading <text>] [--expect-text <text>] [--expect-no-text <text>] [--viewport <preset|WxH>] [--out <dir>] [--dry-run]
  node scripts/control-v3.mjs network-log <route> [--phone <phone>] [--click <testid>] [--expect-screen <name>] [--expect-heading <text>] [--expect-text <text>] [--expect-no-text <text>] [--viewport <preset|WxH>] [--out <dir>] [--dry-run]
  node scripts/control-v3.mjs maintain [--viewport <preset|WxH>] [--dry-run]
  node scripts/control-v3.mjs session [--phone <phone>] [--viewport <preset|WxH>] [--out <dir>] [--dry-run]
  node scripts/control-v3.mjs --help

Commands
  doctor       Probe the app, the browser, and the database schema, print one JSON report.
               Exit 0 when usable and no migration in drizzle/ is unapplied.
  open         Sign in as the given role phone (default ${DEFAULT_PHONE}) and navigate to <route>.
  snapshot     Navigate to <route>, optionally click a [data-testid] control, and write
               a PNG screenshot plus a JSON ARIA snapshot. --before adds a pre-click PNG.
  console      Navigate to <route> and print the console messages and page errors it logged.
               Exit 1 when the page logged an error, because a correct screenshot is not a correct screen.
  network-log  Navigate to <route> and print every request that failed or answered 400 or worse.
               Exit 1 when there is one.
  maintain     Discover every screen the signed-in account's sidebar offers, open each in turn
               plus /sign-in, and report the screen it lands on. Exit 1 when a screen logs a page
               error or lands on no recognisable screen.
  session      Mint a dev session cookie for --phone and write storageState JSON (for agent-browser --state).

Every run of snapshot, console, network-log, and session writes four files under --out:
  <stem>.json     the report that was printed, or session's storageState
  <stem>.stderr   exactly what went to stderr, empty when nothing did
  <stem>.exit     the process's own exit code, 0 or 1, with a trailing newline
  <stem>.png      the screenshot, snapshot only
The stem is <slug>-<command>[-<viewport>]-<stamp>, or session-<phone>[-<viewport>]-<stamp>.
A rerun adds a stem; nothing is overwritten.

Options
  --phone <phone>   Employee phone for POST /api/dev/session (default ${DEFAULT_PHONE};
                    pass "none" for anonymous /sign-in checks).
  --click <testid>  Click [data-testid="<testid>"] before capturing a snapshot.
  --before          With --click, write <stem>.before.png before the click, so the artifact
                    shows the action and the resulting state as a pair.
  --expect-screen <name>   Exit 1 when the landed screen name differs from <name>.
  --expect-heading <text>  Exit 1 when the main h1 differs from <text>.
  --expect-text <text>     Exit 1 when the page body does not contain <text>.
  --expect-no-text <text>  Exit 1 when the page body contains <text>; use it to reject
                           a refusal alert such as "Không có quyền".
  --viewport <val>  Browser viewport preset ("desktop" 1920x1080 default, "mobile" 390x844,
                    or "<width>x<height>").
  --out <dir>       Directory for this run's evidence, relative to the repo root
                    (default ${DEFAULT_OUT}). Written by snapshot, console, network-log,
                    and session; session's <stem>.json is its storageState.
  --dry-run         Print the execution plan in JSON without launching Chromium or writing files.
  -h, --help        Show help.
`);
}

export function parseArgs(rest, command) {
  const flags = new Set();
  const options = {
    phone: DEFAULT_PHONE,
    click: null,
    before: false,
    expectScreen: null,
    expectHeading: null,
    expectText: [],
    expectNoText: [],
    out: null,
    viewport: VIEWPORT_PRESETS.desktop,
    viewportGiven: false,
  };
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
    } else if (arg === "--before") {
      options.before = true;
    } else if (arg === "--expect-screen") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--expect-screen requires a screen name");
      options.expectScreen = next;
      i += 1;
    } else if (arg === "--expect-heading") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--expect-heading requires heading text");
      options.expectHeading = next;
      i += 1;
    } else if (arg === "--expect-text") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--expect-text requires text");
      options.expectText.push(next);
      i += 1;
    } else if (arg === "--expect-no-text") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--expect-no-text requires text");
      options.expectNoText.push(next);
      i += 1;
    } else if (arg === "--viewport") {
      const next = rest[i + 1];
      if (!next) throw new ControlError('--viewport requires "desktop", "mobile", or "<width>x<height>"');
      options.viewport = parseViewport(next);
      options.viewportGiven = true;
      i += 1;
    } else if (arg === "--out") {
      const next = rest[i + 1];
      if (!next) throw new ControlError("--out requires a directory");
      options.out = next;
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
