import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { resolveDatabaseName } from "./control-v3/worktree.mjs";
const root = path.resolve(import.meta.dirname, "..");
const databaseName = resolveDatabaseName();
const begun = Date.now();
const state = { port: 0, baseUrl: "", stateDir: "" };
const shell = process.platform === "win32";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const resultsFile = path.join(root, ".audit", "evidence", "e2e-results.json");
const runFile = path.join(root, ".audit", "evidence", "e2e-run.json");
let blockedReason = null;

function note(phase, extra = {}) {
  fs.mkdirSync(path.dirname(runFile), { recursive: true });
  fs.writeFileSync(
    runFile,
    `${JSON.stringify({ schema: 1, phase, startedAt, commit, args: playwrightArgs, ...extra }, null, 2)}\n`,
  );
}

function block(reason) {
  blockedReason = reason;
  note("blocked", { exit: 1, error: reason });
}

function git(...args) {
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if ((run.status ?? 1) !== 0) {
    const detail = (run.stderr ?? "").trim() || `git ${args.join(" ")} exited ${run.status}`;
    console.error(`e2e needs git to stamp its result file: ${detail}`);
    process.exit(2);
  }
  return run.stdout.trim();
}

const startedAt = new Date(begun).toISOString();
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
  const configured = process.env.CF_STATE_DIR;
  state.stateDir = configured ? path.resolve(root, configured) : path.resolve(root, ".cloudflare/state-e2e");
  const dir = state.stateDir;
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
      block(`e2e server exited early with code ${child.exitCode}`);
      process.exit(1);
    }
    if (Date.now() > deadline) {
      console.error(`e2e server did not answer at ${state.baseUrl} within 120s`);
      block(`e2e server did not answer at ${state.baseUrl} within 120s`);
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
async function dbInfo(base, name = databaseName) {
  try {
    const r = await fetch(`${base}/cdn-cgi/local/explorer/api/d1/database`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return null;
    const payload = await r.json();
    const db = (payload.result ?? []).find((e) => e.name === name);
    if (!db) return null;
    return { name: db.name, uuid: db.uuid };
  } catch {
    return null;
  }
}

async function waitForDatabase(base, child, name = databaseName, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    if (child && child.exitCode !== null) {
      throw new Error(`e2e server exited with code ${child.exitCode} before database ${name} appeared`);
    }
    const info = await dbInfo(base, name);
    if (info?.name === name) return info;
    if (Date.now() > deadline) {
      throw new Error(`e2e database ${name} did not appear at ${base} within ${timeoutMs / 1000}s`);
    }
    await sleep(1000);
  }
}
async function test(args) {
  console.log(`e2e server ${state.baseUrl} state ${state.stateDir}`);
  const dev = await dbInfo("http://localhost:5173");
  if (dev) console.log(`dev db ${dev.name} ${dev.uuid}`);
  const globalTimeout = Number(process.env.E2E_GLOBAL_TIMEOUT_MS ?? 25 * 60 * 1000);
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
const playwrightArgs = [...head, ...tail];
await resolve();
const server = await start();
let code = 1;
try {
  const info = await waitForDatabase(state.baseUrl, server);
  console.log(`e2e db ${info.name} ${info.uuid}`);
  migrate();
  code = await test(playwrightArgs);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  block(e instanceof Error ? e.message : String(e));
  code = 1;
} finally {
  await stop(server);
  server.unref?.();
  if (blockedReason === null) note("done", { exit: code });
}
console.log(`e2e done in ${Math.round((Date.now() - begun) / 1000)}s exit ${code}`);
process.exit(code);
