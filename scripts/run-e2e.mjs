import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { resolveDatabaseName } from "./control-v3/worktree.mjs";
import { isPortTaken, pickPort, portOffset } from "./e2e-port.mjs";
if (process.platform === "linux" && !process.env.CI) {
  if (process.env.ALLOW_LOCAL_E2E !== "1") {
    console.error("e2e is left to GitHub CI on Linux/VPS; pass ALLOW_LOCAL_E2E=1 with a single spec or -g filter.");
    process.exit(2);
  }
  const targeted = process.argv.slice(2).some((a) => a.endsWith(".spec.ts") || a === "-g" || a === "--grep" || a.startsWith("--grep="));
  if (!targeted) {
    console.error("full e2e suite is blocked on Linux/VPS; name a *.spec.ts file or -g filter.");
    process.exit(2);
  }
}
const root = path.resolve(import.meta.dirname, "..");
const databaseName = resolveDatabaseName();
const begun = Date.now();
const state = { port: 0, baseUrl: "", stateDir: "" };
const shell = process.platform === "win32";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function probe(port) {
  return new Promise((resolve) => {
    const s = net.connect(port, "127.0.0.1");
    s.once("connect", () => { s.end(); resolve(false); });
    s.once("error", (e) => { resolve(e && e.code === "ECONNREFUSED"); });
    s.setTimeout(500, () => { s.destroy(); resolve(false); });
  });
}
class PortTakenError extends Error {
  constructor(port) {
    super(`port ${port} is taken`);
    this.port = port;
  }
}

async function resolve(start) {
  let port = start;
  if (!Number.isInteger(port) || port <= 0) port = 5175;
  if (port === 5173) {
    console.error("e2e refuses port 5173: dev server port is reserved");
    process.exit(2);
  }
  state.port = await pickPort(port, probe);
  state.baseUrl = `http://127.0.0.1:${state.port}`;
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
  const child = spawn("pnpm", ["exec", "vite", "--host", "127.0.0.1", "--port", String(state.port), "--strictPort"], {
    cwd: root,
    shell,
    detached: process.platform !== "win32",
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      CF_STATE_DIR: state.stateDir,
      E2E_BASE_URL: state.baseUrl,
      VERIFY_BASE_URL: state.baseUrl,
      DB_BASE_URL: state.baseUrl,
    },
  });
  let taken = false;
  const watch = (chunk, stream) => {
    if (isPortTaken(chunk)) taken = true;
    tag(chunk, stream);
  };
  child.stdout.on("data", (c) => watch(c, process.stdout));
  child.stderr.on("data", (c) => watch(c, process.stderr));
  const deadline = Date.now() + 120000;
  for (;;) {
    if (taken) {
      await stop(child);
      throw new PortTakenError(state.port);
    }
    if (child.exitCode !== null) {
      await stop(child);
      throw new Error(`e2e server exited early with code ${child.exitCode}`);
    }
    if (Date.now() > deadline) {
      await stop(child);
      throw new Error(`e2e server did not answer at ${state.baseUrl} within 120s`);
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
      },
    },
  );
  if (r.signal) {
    console.error(`e2e playwright did not exit ${globalTimeout / 1000}s after its own global timeout and was killed (${r.signal})`);
  }
  return r.status ?? 1;
}
async function stop(child) {
  if (!child || child.pid === undefined) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    return;
  }
  // pnpm -> vite -> workerd share a process group. Killing the leader alone leaves
  // vite and workerd holding the port, their rss and their swap until reboot.
  const groupAlive = () => {
    try { process.kill(-child.pid, 0); return true; } catch { return false; }
  };
  const signalGroup = (sig) => {
    try { process.kill(-child.pid, sig); } catch {}
    try { child.kill(sig); } catch {}
  };
  signalGroup("SIGTERM");
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline && (child.exitCode === null || groupAlive())) await sleep(250);
  signalGroup("SIGKILL");
}
const argv = process.argv.slice(2);
const separator = argv.indexOf("--");
const head = separator >= 0 ? argv.slice(0, separator) : argv;
const tail = separator >= 0 ? argv.slice(separator + 1) : [];
const playwrightArgs = [...head, ...tail];
const basePort = Number(process.env.E2E_PORT ?? 5175);
const startPort =
  (Number.isInteger(basePort) && basePort > 0 ? basePort : 5175) + portOffset(process.env.GITHUB_RUN_ID);
async function boot() {
  let attemptPort = startPort;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await resolve(attemptPort);
    try {
      return await start();
    } catch (e) {
      if (!(e instanceof PortTakenError)) throw e;
      attemptPort = state.port + 1;
    }
  }
  throw new Error("e2e could not bind a free port after 5 attempts");
}
let server;
try {
  server = await boot();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
let code = 1;
try {
  const info = await waitForDatabase(state.baseUrl, server);
  console.log(`e2e db ${info.name} ${info.uuid}`);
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
