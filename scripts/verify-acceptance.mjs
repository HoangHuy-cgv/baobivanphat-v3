import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const base = process.env.VERIFY_BASE_URL ?? "http://localhost:5173";
if (new URL(base).port === "5173") {
  console.error("verify refuses port 5173: dev server port is reserved");
  process.exit(2);
}
const TEMP_PASSWORD = "VanPhat!2026";
const CHANGED_PASSWORD = "VanPhat!2026-doi";
const workers = [
  { label: "warehouse", phone: "0901000001", password: TEMP_PASSWORD },
  { label: "accountant", phone: "0901000002", password: TEMP_PASSWORD },
  { label: "director", phone: "0901000003", password: TEMP_PASSWORD },
];

const checks = [];
function record(name, expected, actual, detail = "") {
  const passed = String(expected) === String(actual);
  checks.push({ name, expected, actual, passed, detail });
  console.log(`${passed ? "pass" : "FAIL"}  ${name}  expected ${expected}, got ${actual}${detail ? `  ${detail}` : ""}`);
}

async function devSeedKey() {
  const file = path.join(root, ".dev.vars");
  if (!existsSync(file)) return "";
  const text = await readFile(file, "utf8");
  const match = /^DEV_SEED_KEY\s*=\s*(.*)$/m.exec(text);
  return match ? match[1].trim().replace(/^["']|["']$/g, "") : "";
}

class Jar {
  constructor() {
    this.cookies = new Map();
  }
  absorb(response) {
    for (const header of response.headers.getSetCookie?.() ?? []) {
      const pair = header.split(";")[0];
      const index = pair.indexOf("=");
      this.cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
  }
  header() {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

async function call(pathname, { method = "GET", body, jar, headers = {} } = {}) {
  const response = await fetch(new URL(pathname, base), {
    method,
    headers: {
      origin: base,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(jar && jar.header() ? { cookie: jar.header() } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  jar?.absorb(response);
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { status: response.status, json, text };
}

const seedKey = await devSeedKey();
if (!seedKey) {
  console.error("verify: DEV_SEED_KEY is missing from .dev.vars");
  process.exit(1);
}

const seed = await call("/api/dev/seed", { method: "POST", headers: { "x-seed-key": seedKey } });
record("seed employees", 200, seed.status);

const jars = {};
for (const worker of workers) {
  const jar = new Jar();
  const signIn = await call("/api/auth/sign-in/phone-number", {
    method: "POST",
    body: { phoneNumber: worker.phone, password: worker.password },
    jar,
  });
  record(`${worker.label} sign-in`, 200, signIn.status);
  if (signIn.status !== 200) console.error(`  body: ${signIn.text.slice(0, 300)}`);
  jars[worker.label] = jar;

  const refused = await call("/api/access/me", { jar });
  if (worker.label === "warehouse") {
    record("first access refused", 409, refused.status, refused.json?.error ?? "");
  }

  const changed = await call("/api/auth/change-password", {
    method: "POST",
    body: {
      currentPassword: worker.password,
      newPassword: CHANGED_PASSWORD,
      revokeOtherSessions: false,
    },
    jar,
  });
  record(`${worker.label} change password`, 200, changed.status);
  worker.password = CHANGED_PASSWORD;

  const me = await call("/api/access/me", { jar });
  record(`${worker.label} session after reload`, 200, me.status, me.json?.employee ? `role ${me.json.employee.role}` : "");
}

const denied = await call("/api/access/check-action", {
  method: "POST",
  body: { action: "post_receipt" },
  jar: jars.warehouse,
});
record("warehouse post_receipt", 403, denied.status, denied.json?.error ?? "");

const allowed = await call("/api/access/check-action", {
  method: "POST",
  body: { action: "post_receipt" },
  jar: jars.accountant,
});
record("accountant post_receipt", 200, allowed.status);

const anonymous = await call("/api/access/check-action", { method: "POST", body: { action: "post_receipt" } });
record("anonymous post_receipt", 401, anonymous.status);

const lockPhone = workers[0].phone;
for (let attempt = 1; attempt <= 5; attempt += 1) {
  const wrong = await call("/api/auth/sign-in/phone-number", {
    method: "POST",
    body: { phoneNumber: lockPhone, password: `sai-mat-khau-${attempt}` },
  });
  record(`wrong password ${attempt}`, 401, wrong.status);
}
const afterLock = await call("/api/auth/sign-in/phone-number", {
  method: "POST",
  body: { phoneNumber: lockPhone, password: workers[0].password },
});
record("correct password while locked", 423, afterLock.status, afterLock.json?.error ?? "");

const accountantUnlock = await call("/api/access/unlock", {
  method: "POST",
  body: { phone: lockPhone },
  jar: jars.accountant,
});
record("accountant unlock", 403, accountantUnlock.status, accountantUnlock.json?.error ?? "");

const directorUnlock = await call("/api/access/unlock", {
  method: "POST",
  body: { phone: lockPhone },
  jar: jars.director,
});
record("director unlock", 200, directorUnlock.status, `unlocked ${directorUnlock.json?.unlocked}`);

const afterUnlock = await call("/api/auth/sign-in/phone-number", {
  method: "POST",
  body: { phoneNumber: lockPhone, password: workers[0].password },
});
record("correct password after unlock", 200, afterUnlock.status);

for (const worker of workers) {
  const restored = await call("/api/auth/change-password", {
    method: "POST",
    body: {
      currentPassword: worker.password,
      newPassword: TEMP_PASSWORD,
      revokeOtherSessions: false,
    },
    jar: jars[worker.label],
  });
  record(`${worker.label} restore password`, 200, restored.status);
}

const reset = await call("/api/dev/seed", { method: "POST", headers: { "x-seed-key": seedKey } });
record("seed resets the fixture", 200, reset.status);

const failed = checks.filter((check) => !check.passed);
console.log(`\n${checks.length - failed.length}/${checks.length} acceptance checks passed`);
if (failed.length > 0) {
  console.error(`verify failed: ${failed.map((check) => check.name).join(", ")}`);
  process.exit(1);
}
console.log("verify passed");
