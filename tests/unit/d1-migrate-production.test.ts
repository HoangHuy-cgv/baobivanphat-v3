import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { migrationFiles } from "../../scripts/control-v3/schema.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const scriptPath = path.join(root, "scripts/d1-migrate-production.mjs");
const fakeCf = path.join(root, "tests/fixtures/d1-fake-cf.mjs");

const RISKY = [
  "0030_sales_order_line_quantity_micros_positive.sql",
  "0031_drop_sales_quantity_lock.sql",
] as const;

const QUERY_0030 = "select count(*) as n from sales_order_line where quantity_micros <= 0";
const QUERY_0031 = "select count(*) as n from sales_quantity_lock";

interface Query {
  contains: string;
  count?: number;
  error?: string;
}

interface Scenario {
  databases: { uuid: string; name: string }[];
  bookkeeping: boolean;
  applied: string[];
  appTables: number;
  pending: string[];
  after: string[];
  queries: Query[];
  applyExit: number;
}

async function base(): Promise<Scenario> {
  const files = await migrationFiles();
  return {
    databases: [{ uuid: "uuid-1", name: "baobivanphat-v3" }],
    bookkeeping: true,
    applied: files.filter((file) => !RISKY.some((name) => name === file)),
    appTables: 20,
    pending: files.filter((file) => RISKY.some((name) => name === file)),
    after: [],
    queries: [
      { contains: QUERY_0030, count: 0 },
      { contains: QUERY_0031, count: 0 },
    ],
    applyExit: 0,
  };
}

async function run(overrides: Partial<Scenario>) {
  const scenario = { ...(await base()), ...overrides };
  const dir = mkdtempSync(path.join(os.tmpdir(), "d1-migrate-"));
  const scenarioPath = path.join(dir, "scenario.json");
  const statePath = path.join(dir, "state");
  const logPath = path.join(dir, "cf.log");
  writeFileSync(scenarioPath, JSON.stringify(scenario));
  const result = spawnSync(process.execPath, [scriptPath], {
    encoding: "utf8",
    timeout: 60000,
    env: {
      ...process.env,
      D1_CF_BIN: fakeCf,
      D1_FAKE_SCENARIO: scenarioPath,
      D1_FAKE_STATE: statePath,
      D1_FAKE_LOG: logPath,
    },
  });
  const calls = readFileSync(logPath, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as string[]);
  return { result, calls };
}

function applied(calls: string[][]): string[][] {
  return calls.filter((call) => call.slice(0, 3).join(" ") === "d1 migrations apply");
}

describe("production migration step", () => {
  it("resolves the database, proves the preflight, applies, and re-lists", async () => {
    const { result, calls } = await run({});

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("database: baobivanphat-v3 uuid-1");
    expect(result.stdout).toContain("d1_migrations: present");
    expect(result.stdout).toContain("pending: 0030_sales_order_line_quantity_micros_positive.sql 0031_drop_sales_quantity_lock.sql");
    expect(result.stdout).toContain(`precondition ${RISKY[0]}: 0 (must be 0)`);
    expect(result.stdout).toContain(`precondition ${RISKY[1]}: 0 (must be 0)`);
    expect(result.stdout).toContain("apply: 2 pending");
    expect(result.stdout).toContain("pending after apply: none");

    expect(calls[0]).toEqual(["d1", "list", "--name", "baobivanphat-v3"]);
    expect(calls).toContainEqual(["d1", "query", "uuid-1", "--sql", QUERY_0030]);
    expect(calls).toContainEqual(["d1", "query", "uuid-1", "--sql", QUERY_0031]);
    expect(applied(calls)).toEqual([
      ["d1", "migrations", "apply", "uuid-1", "--dir", "drizzle"],
    ]);
    expect(calls.at(-1)).toEqual(["d1", "migrations", "list", "uuid-1", "--dir", "drizzle"]);
  });

  it("fails on dirty data and never applies", async () => {
    const { result, calls } = await run({
      queries: [
        { contains: QUERY_0030, count: 4 },
        { contains: QUERY_0031, count: 0 },
      ],
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      `migrate: FAILED ${RISKY[0]}: sales_order_line.quantity_micros <= 0 must be 0, found 4`,
    );
    expect(applied(calls)).toEqual([]);
  });

  it("fails when 0031 still holds rows", async () => {
    const { result, calls } = await run({
      queries: [
        { contains: QUERY_0030, count: 0 },
        { contains: QUERY_0031, count: 2 },
      ],
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(`migrate: FAILED ${RISKY[1]}: sales_quantity_lock must hold 0 rows, found 2`);
    expect(applied(calls)).toEqual([]);
  });

  it("fails when the bookkeeping table is missing on a populated database", async () => {
    const files = await migrationFiles();
    const { result, calls } = await run({
      bookkeeping: false,
      applied: [],
      pending: files,
      after: files,
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain("d1_migrations: absent");
    expect(result.stdout).toContain("d1_migrations is missing but the database has 20 application tables");
    expect(applied(calls)).toEqual([]);
  });

  it("bootstraps a fresh database where both risky tables are absent", async () => {
    const files = await migrationFiles();
    const { result, calls } = await run({
      bookkeeping: false,
      applied: [],
      appTables: 0,
      pending: files,
      after: [],
      queries: [
        { contains: QUERY_0030, error: "no such table: sales_order_line" },
        { contains: QUERY_0031, error: "no such table: sales_quantity_lock" },
      ],
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("d1_migrations: absent");
    expect(result.stdout).toContain(`precondition ${RISKY[0]}: 0 (must be 0)`);
    expect(result.stdout).toContain(`precondition ${RISKY[1]}: 0 (must be 0)`);
    expect(result.stdout).toContain(`apply: ${files.length} pending`);
    expect(result.stdout).toContain("pending after apply: none");
    expect(applied(calls)).toHaveLength(1);
  });

  it("keeps a real query failure on 0031 out of the missing-table exemption", async () => {
    const { result, calls } = await run({
      queries: [
        { contains: QUERY_0030, count: 0 },
        { contains: QUERY_0031, error: "authentication error" },
      ],
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain("authentication error");
    expect(result.stdout).not.toContain(`precondition ${RISKY[1]}: 0`);
    expect(applied(calls)).toEqual([]);
  });

  it("fails the step when apply fails", async () => {
    const { result } = await run({ applyExit: 1 });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain("migrate: FAILED cf d1 migrations apply failed");
    expect(result.stdout).not.toContain("pending after apply");
  });

  it("fails when a migration is still pending after apply", async () => {
    const { result } = await run({ after: [RISKY[1]] });

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(`pending after apply: ${RISKY[1]}`);
    expect(result.stdout).toContain(`migrations remain after apply: ${RISKY[1]}`);
  });
});
