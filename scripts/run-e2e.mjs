import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { changedPaths, resolve as resolveScope } from "./e2e-scope.mjs";
const root = path.resolve(import.meta.dirname, "..");
const begun = Date.now();
const state = { port: 0, baseUrl: "", stateDir: "" };
const shell = process.platform === "win32";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const resultsFile = path.join(root, ".audit", "evidence", "e2e-results.json");

function git(...args) {
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if ((run.status ?? 1) !== 0) {
    const detail = (run.stderr ?? "").trim() || `git ${args.join(" ")} exited ${run.status}`;
    console.error(`e2e needs git to stamp its result file: ${detail}`);
    process.exit(2);
  }
  return run.stdout.trim();
}

// #e2e-results: the clock is read once, before HEAD, so the file states when this process began and
// the gate can refuse a file that started before its own commit existed.
const startedAt = new Date(begun).toISOString();
// #e2e-results: the commit is read once, before the server starts, so the file can never claim a
// HEAD this run did not build from.
const commit = git("rev-parse", "HEAD");
const dirty = git("status", "--porcelain", "--untracked-files=no") === "" ? "false" : "true";

function probe(port) {
  return new Promise((resolve) => {
    const s = net.connect(port, "127.0.0.1");
    s.once("connect", () => { s.end(); resolve(false); });
    s.once("error", (e) => { resolve(e && e.code === "ECONNREFUSED"); });
    s.setTimeout(500, () => { s.destroy(); resolve(false); });
  });
}
async function resolve() {
  let port = Number(process.env.E2E_PORT ?? 5175);
  if (!Number.isInteger(port) || port <= 0) port = 5175;
  if (port === 5173) {
    console.error("e2e refuses port 5173: dev server port is reserved");
    process.exit(2);
  }
  while (port === 5173 || !(await probe(port))) port += 1;
  state.port = port;
  state.baseUrl = `http://localhost:${port}`;
  state.stateDir = process.env.CF_STATE_DIR ?? ".cloudflare/state-e2e";
  const dir = path.resolve(root, state.stateDir);
  if (dir === root || !dir.startsWith(root + path.sep)) {
    console.error("e2e refuses a state dir outside the repo");
    process.exit(2);
  }
  fs.rmSync(dir, { recursive: true, force: true });
}
function tag(chunk, stream) {
  for (const line of String(chunk).split("\n")) {
    if (line.length > 0) stream.write(`[e2e-server] ${line}\n`);
  }
}
async function start() {
  const child = spawn("pnpm", ["exec", "vite", "--port", String(state.port), "--strictPort"], {
    cwd: root,
    shell,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      CF_STATE_DIR: state.stateDir,
      E2E_BASE_URL: state.baseUrl,
      VERIFY_BASE_URL: state.baseUrl,
      DB_BASE_URL: state.baseUrl,
    },
  });
  child.stdout.on("data", (c) => tag(c, process.stdout));
  child.stderr.on("data", (c) => tag(c, process.stderr));
  const deadline = Date.now() + 120000;
  for (;;) {
    if (child.exitCode !== null) {
      console.error(`e2e server exited early with code ${child.exitCode}`);
      process.exit(1);
    }
    if (Date.now() > deadline) {
      console.error(`e2e server did not answer at ${state.baseUrl} within 120s`);
      if (process.platform === "win32") {
        spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        try { child.kill("SIGTERM"); } catch {}
        await sleep(2000);
        try { child.kill("SIGKILL"); } catch {}
      }
      process.exit(1);
    }
    try {
      // A probe that cannot itself hang: without the signal one stalled connection blocks the
      // loop forever and the deadline above is never reached.
      const r = await fetch(`${state.baseUrl}/api/access/me`, { signal: AbortSignal.timeout(2000) });
      if (r) break;
    } catch {}
    await sleep(1000);
  }
  return child;
}
function migrate() {
  const r = spawnSync(process.execPath, [path.join(root, "scripts", "db-migrate.mjs")], {
    cwd: root,
    shell,
    stdio: "inherit",
    env: { ...process.env, DB_BASE_URL: state.baseUrl },
  });
  if ((r.status ?? 1) !== 0) {
    throw new Error(`e2e migrate failed with exit ${r.status ?? 1}`);
  }
}
async function dbInfo(base) {
  try {
    const r = await fetch(`${base}/cdn-cgi/local/explorer/api/d1/database`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return null;
    const payload = await r.json();
    const db = (payload.result ?? []).find((e) => e.name === "DB") ?? payload.result?.[0];
    if (!db) return null;
    return { name: db.name, uuid: db.uuid };
  } catch {
    return null;
  }
}
async function test(args) {
  const info = await dbInfo(state.baseUrl);
  console.log(`e2e server ${state.baseUrl} state ${state.stateDir}`);
  if (info) console.log(`e2e db ${info.name} ${info.uuid}`);
  const dev = await dbInfo("http://localhost:5173");
  if (dev) console.log(`dev db ${dev.name} ${dev.uuid}`);
  // Playwright owns the clock. --global-timeout fails the run, names the spec that was still
  // running, and writes the trace, where killing the process leaves no report at all. This guards a
  // suite-level hang, never a duration budget: on 2026-11-15 the full suite took 614s and a ten
  // minute guard cut it off after 18 of 21 tests, so any value near a healthy run silently drops specs.
  const globalTimeout = Number(process.env.E2E_GLOBAL_TIMEOUT_MS ?? 25 * 60 * 1000);
  // A killed run must not leave the previous run's green file behind for the gate to accept.
  fs.rmSync(resultsFile, { force: true });
  const r = spawnSync(
    "pnpm",
    ["exec", "playwright", "test", "--global-timeout", String(globalTimeout), ...args],
    {
      cwd: root,
      shell,
      stdio: "inherit",
      timeout: globalTimeout + 120000,
      env: {
        ...process.env,
        VERIFY_BASE_URL: state.baseUrl,
        E2E_COMMIT: commit,
        E2E_DIRTY: dirty,
        E2E_STARTED_AT: startedAt,
      },
    },
  );
  if (r.signal) {
    console.error(`e2e playwright did not exit ${globalTimeout / 1000}s after its own global timeout and was killed (${r.signal})`);
  }
  return r.status ?? 1;
}
async function stop(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }
  try { child.kill("SIGTERM"); } catch {}
  const deadline = Date.now() + 8000;
  while (child.exitCode === null && Date.now() < deadline) await sleep(250);
  if (child.exitCode === null) {
    try { child.kill("SIGKILL"); } catch {}
  }
}
const argv = process.argv.slice(2);
const separator = argv.indexOf("--");
const head = separator >= 0 ? argv.slice(0, separator) : argv;
const tail = separator >= 0 ? argv.slice(separator + 1) : [];
let playwrightArgs = [...head, ...tail];
const changed = head.includes("--changed");
if (changed) {
  let base = null;
  const own = [];
  for (let index = 0; index < head.length; index += 1) {
    if (head[index] === "--changed") continue;
    if (head[index] === "--base") {
      base = head[index + 1] ?? null;
      index += 1;
      continue;
    }
    own.push(head[index]);
  }
  const scope = resolveScope(changedPaths(root, base), { root });
  for (const entry of scope.entries) {
    const shown = entry.mode === "full" ? "full" : entry.mode === "none" ? "none" : entry.specs.join(", ");
    console.log(`${entry.path} -> ${entry.owner} -> ${shown}`);
  }
  if (scope.mode === "none") {
    for (const reason of scope.reasons) console.log(`  ${reason}`);
    console.log("e2e scope: no changed path selects a spec, nothing to run");
    process.exit(0);
  }
  if (scope.mode === "full") {
    console.log("e2e scope: full");
    playwrightArgs = [...own, ...tail];
  } else {
    console.log(`e2e scope: ${scope.specs.length} specs`);
    playwrightArgs = [...scope.specs.map((spec) => `tests/e2e/${spec}`), ...own, ...tail];
  }
}
await resolve();
const server = await start();
let code = 1;
try {
  migrate();
  code = await test(playwrightArgs);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  code = 1;
} finally {
  await stop(server);
  server.unref?.();
}
console.log(`e2e done in ${Math.round((Date.now() - begun) / 1000)}s exit ${code}`);
process.exit(code);
