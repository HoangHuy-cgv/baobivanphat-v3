import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import type { Env } from "../src/modules/platform/public.ts";
import { createApp, type ModuleRoutes } from "./app.ts";

const discovered = import.meta.glob<ModuleRoutes>("../src/modules/*/routes.ts", { eager: true });

const root = path.resolve(import.meta.dirname, "..");

function applyMigrations(db: DatabaseSync): void {
  db.exec("begin");
  for (const name of readdirSync(path.join(root, "drizzle")).filter((file) => file.endsWith(".sql")).sort()) {
    const sql = readFileSync(path.join(root, "drizzle", name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
  db.exec("commit");
}

function envFor(db: DatabaseSync): Env {
  return {
    DB: {
      prepare(sql: string) {
        const statement = db.prepare(sql);
        const columns = statement.columns().map((column) => column.name);
        return {
          bind(...params: unknown[]) {
            const values = params as never[];
            return {
              async first<T>(): Promise<T | null> {
                return (statement.get(...values) as T | undefined) ?? null;
              },
              async run() {
                const info = statement.run(...values);
                return {
                  success: true,
                  meta: { last_row_id: Number(info.lastInsertRowid), changes: Number(info.changes) },
                };
              },
              async all<T>() {
                return { results: statement.all(...values) as T[] };
              },
              async raw() {
                return statement
                  .all(...values)
                  .map((row) => columns.map((name) => (row as Record<string, unknown>)[name]));
              },
            };
          },
        };
      },
    },
    BETTER_AUTH_URL: "http://localhost",
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
    DEV_SEED_KEY: "test-key",
  } as unknown as Env;
}

function openDatabase(): DatabaseSync {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-seed-"));
  const db = new DatabaseSync(path.join(directory, "seed.sqlite"));
  applyMigrations(db);
  return db;
}

describe("dev seed guard", () => {
  it("refuses with 409 when the database holds real data", async () => {
    const db = openDatabase();
    db.exec("insert into import_marker (id, source, imported_at) values (1, 'v1-export-2026-10-22', 0)");
    const app = createApp(Object.values(discovered));
    const response = await app.request(
      "/api/dev/seed",
      { method: "POST", headers: { "x-seed-key": "test-key" } },
      envFor(db),
    );
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "real_data_present" });
    db.close();
  });

  it("refuses with 409 on a database holding real data even where no seed key exists", async () => {
    const db = openDatabase();
    db.exec("insert into import_marker (id, source, imported_at) values (1, 'v1-export-2026-10-22', 0)");
    const app = createApp(Object.values(discovered));
    const env = { ...envFor(db), DEV_SEED_KEY: undefined } as unknown as Env;
    const response = await app.request("/api/dev/seed", { method: "POST" }, env);
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({ error: "real_data_present" });
    db.close();
  });
});
