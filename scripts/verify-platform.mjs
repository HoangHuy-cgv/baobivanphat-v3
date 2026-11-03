import { DOCUMENT_LIMIT, formatCode, resolveSeries } from "../src/modules/platform/model/code.ts";

const base = process.env.DB_BASE_URL ?? "http://localhost:5173";
const explorer = new URL("/cdn-cgi/local/explorer/api/d1/database", base);

let databaseId;
try {
  const listing = await (await fetch(explorer)).json();
  databaseId = (listing.result ?? []).find((entry) => entry.name === "DB")?.uuid;
} catch (error) {
  console.error(`verify-platform cannot reach ${base}: ${error.message}`);
  console.error("start the dev server first: pnpm dev");
  process.exit(1);
}
if (!databaseId) {
  console.error(`verify-platform found no local database named DB at ${base}`);
  process.exit(1);
}

const endpoint = new URL(`${explorer.pathname}/${databaseId}/raw`, base);

// The local explorer's raw endpoint accepts text parameters only (a numeric or null
// parameter answers "Invalid input"), so the proof inlines its values with SQL
// escaping. The database, the statements, and the service code are the real ones.
function literal(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`cannot inline ${value}`);
    return String(value);
  }
  return `'${String(value).replaceAll("'", "''")}'`;
}

function inline(sql, params) {
  const parts = sql.split("?");
  if (parts.length - 1 !== params.length) {
    throw new Error(`inline expected ${parts.length - 1} values, got ${params.length}`);
  }
  return parts.reduce((text, part, index) => text + (index === 0 ? "" : literal(params[index - 1])) + part);
}

async function raw(sql, params = []) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sql: inline(sql, params) }),
  });
  const payload = await response.json();
  const result = payload.result?.[0];
  if (!response.ok || !result?.success) {
    const detail = payload.errors?.map((error) => error.message).join("; ") || JSON.stringify(payload);
    throw new Error(detail);
  }
  return result;
}

function rowsOf(result) {
  const { columns, rows } = result.results;
  return rows.map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]])));
}

function database() {
  return {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async first() {
              return rowsOf(await raw(sql, params))[0] ?? null;
            },
            async all() {
              return { results: rowsOf(await raw(sql, params)) };
            },
            async run() {
              const result = await raw(sql, params);
              return { success: true, meta: result.meta };
            },
          };
        },
      };
    },
  };
}

const failures = [];
function check(ok, message, evidence) {
  const suffix = evidence === undefined ? "" : `  ${evidence}`;
  if (ok) {
    console.log(`  ok    ${message}${suffix}`);
  } else {
    failures.push(message);
    console.log(`  FAIL  ${message}${suffix}`);
  }
}

function pad(value, width) {
  return String(value).padStart(width, "0");
}

async function maxOf(series) {
  const row = await raw("select coalesce(max(value), 0) as value from code_allocation where series = ?", [series]);
  return Number(rowsOf(row)[0].value);
}

async function countAllocations() {
  const row = await raw("select count(*) as total from code_allocation");
  return Number(rowsOf(row)[0].total);
}

async function countChanges() {
  const row = await raw("select count(*) as total from change_log");
  return Number(rowsOf(row)[0].total);
}

async function refuses(sql, params = []) {
  try {
    await raw(sql, params);
    return false;
  } catch {
    return true;
  }
}

const { allocateCode } = await import("../src/modules/platform/service/code.ts");
const { recordChange } = await import("../src/modules/platform/service/change-log.ts");

const env = { DB: database(), BETTER_AUTH_URL: base, BETTER_AUTH_SECRET: "proof" };
const runId = crypto.randomUUID();
const at = new Date("2026-11-15T03:00:00Z");
const document = { kind: "document", prefix: "SX" };
const series = resolveSeries(document, at);

console.log(`verify-platform on ${databaseId}, run ${runId}`);

const start = await maxOf(series.key);
const burst = await Promise.all(
  Array.from({ length: 20 }, (_, index) =>
    allocateCode(env, { request: document, requestId: `${runId}-burst-${index}`, at }),
  ),
);
const values = burst.map((code) => code.value);
const expected = Array.from({ length: 20 }, (_, index) => start + index + 1);
const codes = burst.map((code) => code.code);
check(new Set(codes).size === 20, "20 concurrent calls issue 20 distinct codes", codes.slice(0, 3).join(" "));
check(
  values.every((value) => expected.includes(value)) &&
    new Set(values).size === 20 &&
    Math.max(...values) - Math.min(...values) === 19,
  "20 concurrent calls take 20 consecutive numbers",
  `${Math.min(...values)}..${Math.max(...values)} after ${start}`,
);

const rowsBeforeRetry = await countAllocations();
const retries = await Promise.all(
  [0, 1, 2].map(() =>
    allocateCode(env, { request: document, requestId: `${runId}-one-action`, at }),
  ),
);
check(new Set(retries.map((code) => code.code)).size === 1, "three retries of one action issue one code", retries[0].code);
check((await countAllocations()) === rowsBeforeRetry + 1, "the retries spend one number");

const rowsBeforeRefusal = await countAllocations();
for (const request of [
  { request: { kind: "document", prefix: "ZZ" }, requestId: `${runId}-bad-prefix` },
  { request: document, requestId: "   " },
]) {
  let refusal = null;
  try {
    await allocateCode(env, { ...request, at });
  } catch (error) {
    refusal = error;
  }
  check(refusal !== null, `the call ${JSON.stringify(request.request)} ${JSON.stringify(request.requestId)} is refused`, refusal?.code ?? "no error");
}
check((await countAllocations()) === rowsBeforeRefusal, "a refused call leaves no row");
const afterRefusal = await allocateCode(env, { request: document, requestId: `${runId}-after-refusal`, at });
check(afterRefusal.value === start + 22, "the next code after a refusal is consecutive", afterRefusal.code);

const boundaryYear = "99";
const usedMonths = new Set(
  rowsOf(
    await raw("select distinct substr(series, 4, 4) as month from code_allocation where series like 'SX-99%'"),
  ).map((row) => row.month),
);
let boundaryMonth = 0;
for (let month = 1; month <= 11; month += 1) {
  const current = `${boundaryYear}${pad(month, 2)}`;
  const next = `${boundaryYear}${pad(month + 1, 2)}`;
  if (!usedMonths.has(current) && !usedMonths.has(next)) {
    boundaryMonth = month;
    break;
  }
}
if (boundaryMonth === 0) boundaryMonth = 1;
const monthBoundary = new Date(Date.UTC(2099, boundaryMonth, 1) - 7 * 3_600_000);
const januaryEnd = new Date(monthBoundary.getTime() - 1);
const februaryStart = monthBoundary;
const january = resolveSeries(document, januaryEnd);
const february = resolveSeries(document, februaryStart);
const januaryBefore = await maxOf(january.key);
const februaryBefore = await maxOf(february.key);
const lastJanuary = await allocateCode(env, { request: document, requestId: `${runId}-january`, at: januaryEnd });
const firstFebruary = await allocateCode(env, { request: document, requestId: `${runId}-february`, at: februaryStart });
check(lastJanuary.value === januaryBefore + 1, "23:59:59 in Vietnam stays in the old month", lastJanuary.code);
check(firstFebruary.value === februaryBefore + 1, "00:00:00 in Vietnam opens the new month", firstFebruary.code);
console.log(`  note  ${january.key} begins at ${januaryBefore + 1}, ${february.key} begins at ${februaryBefore + 1}`);
check(lastJanuary.code !== firstFebruary.code, "the new month reissues no code", `${lastJanuary.code} then ${firstFebruary.code}`);

const master = { kind: "master", prefix: "CTI" };
const masterBefore = await maxOf("CTI");
const masterOne = await allocateCode(env, { request: master, requestId: `${runId}-master-1`, at: januaryEnd });
const masterTwo = await allocateCode(env, { request: master, requestId: `${runId}-master-2`, at: februaryStart });
check(
  masterOne.value === masterBefore + 1 && masterTwo.value === masterBefore + 2,
  "a master series never resets across a month",
  `${masterOne.code} then ${masterTwo.code}`,
);

const everything = rowsOf(await raw("select series, value from code_allocation"));
const printed = everything.map((row) => {
  const [prefix, yearMonth] = String(row.series).split("-");
  const resolved =
    yearMonth === undefined
      ? resolveSeries({ kind: "master", prefix }, at)
      : { kind: "document", prefix, key: row.series, yearMonth, limit: DOCUMENT_LIMIT };
  return formatCode(resolved, Number(row.value));
});
check(new Set(printed).size === printed.length, "no code is issued twice in the whole table", `${printed.length} codes`);

const actor = { userId: "proof-user", phone: null, name: "Proof Actor" };
const editAt = new Date("2026-11-15T03:00:00Z");
const changesBefore = await countChanges();
const stored = await recordChange(
  env,
  actor,
  { entity: "sales_order", entityId: `${runId}`, field: "unit_price_vnd", before: "1000", after: "1200" },
  editAt,
);
const changesAfter = await countChanges();
check(stored !== null && changesAfter === changesBefore + 1, "one human edit writes exactly one row");
const rows = rowsOf(await raw("select * from change_log where id = ?", [stored.id]));
const row = rows[0];
check(
  row.entity === "sales_order" &&
    row.entity_id === runId &&
    row.field === "unit_price_vnd" &&
    row.before === "1000" &&
    row.after === "1200" &&
    row.actor_id === "proof-user" &&
    Number(row.at) === Math.floor(editAt.getTime() / 1000),
  "the row carries actor, entity, field, before, after, and time",
  JSON.stringify(row),
);

const noActor = await recordChange(
  env,
  null,
  { entity: "sales_order", entityId: `${runId}`, field: "unit_price_vnd", before: "1200", after: "1300" },
  editAt,
);
check(noActor === null && (await countChanges()) === changesAfter, "a write no human performed writes no row");

const noChange = await recordChange(
  env,
  actor,
  { entity: "sales_order", entityId: `${runId}`, field: "unit_price_vnd", before: "1200", after: "1200" },
  editAt,
);
check(noChange === null && (await countChanges()) === changesAfter, "a save that changes nothing writes no row");

check(await refuses("update change_log set after = 'tampered' where id = ?", [stored.id]), "change_log refuses an update");
check(await refuses("delete from change_log where id = ?", [stored.id]), "change_log refuses a delete");
check(await refuses("update code_allocation set value = 0 where series = ?", [series.key]), "code_allocation refuses an update");
check(await refuses("delete from code_allocation where series = ?", [series.key]), "code_allocation refuses a delete");

if (failures.length > 0) {
  console.error(`verify-platform: ${failures.length} failure(s)`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`verify-platform passed: ${printed.length} allocations, ${await countChanges()} change rows on ${databaseId}`);
