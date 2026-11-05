import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it } from "vitest";

import type { Env } from "../../platform/public.ts";
import { EmployeeRoleError, assignEmployeeRole as resolveEmployeeRole } from "../model/employee-role.ts";
import type { Role } from "../model/roles.ts";
import { assignEmployeeRole } from "./employee.ts";

const root = path.resolve(import.meta.dirname, "../../../..");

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
                  meta: {
                    last_row_id: Number(info.lastInsertRowid),
                    changes: Number(info.changes),
                  },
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
  } as unknown as Env;
}

function applyMigrations(db: DatabaseSync): void {
  const directory = path.join(root, "drizzle");
  const files = readdirSync(directory)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const name of files) {
    const sql = readFileSync(path.join(directory, name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
}

function openDatabase(): { db: DatabaseSync; env: Env } {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-employee-role-"));
  const db = new DatabaseSync(path.join(directory, "employee.sqlite"));
  applyMigrations(db);
  db.exec("pragma foreign_keys = on");
  db.exec(
    "insert into user (id, name, email, email_verified, created_at, updated_at) " +
      "values ('user-1', 'Lan', 'lan@example.com', 0, 0, 0)",
  );
  db.exec(
    "insert into employee (id, code, name, phone, role, user_id, status, created_at) " +
      "values ('emp-1', 'NV-00001', 'Lan', '0901000001', 'sales', 'user-1', 'active', 0)",
  );
  return { db, env: envFor(db) };
}

function storedRole(db: DatabaseSync): string {
  const row = db.prepare("select role from employee where id = 'emp-1'").get() as { role: string };
  return row.role;
}

async function readError(response: Response): Promise<string> {
  const payload = (await response.json()) as { error?: string };
  return payload.error ?? "";
}

describe("assignEmployeeRole", () => {
  let db: DatabaseSync;
  let env: Env;

  beforeEach(() => {
    const opened = openDatabase();
    db = opened.db;
    env = opened.env;
  });

  it("refuses a second role and the employee keeps the one it holds", async () => {
    const same = await assignEmployeeRole(env, "emp-1", ["sales"]);
    expect(same.status).toBe(200);
    expect(storedRole(db)).toBe("sales");

    const added = await assignEmployeeRole(env, "emp-1", ["accountant"]);
    expect(added.status).toBe(400);
    expect(await readError(added)).toBe("second_role");
    expect(storedRole(db)).toBe("sales");

    const both = await assignEmployeeRole(env, "emp-1", ["sales", "accountant"]);
    expect(both.status).toBe(400);
    expect(await readError(both)).toBe("second_role");
    expect(storedRole(db)).toBe("sales");
  });

  it("refuses two roles for a floor helper and leaves them with none", () => {
    let held: Role | null = null;
    let code: string | null = null;
    try {
      held = resolveEmployeeRole(held, ["director", "warehouse"]);
    } catch (error) {
      code = error instanceof EmployeeRoleError ? error.code : "other";
    }
    expect(code).toBe("second_role");
    expect(held).toBeNull();
    expect(resolveEmployeeRole(null, ["warehouse"])).toBe("warehouse");
  });
});
