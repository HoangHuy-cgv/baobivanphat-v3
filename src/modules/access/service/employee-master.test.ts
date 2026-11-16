import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Actor, Env } from "../../platform/public.ts";
import { listChanges } from "../../platform/public.ts";
import type { Role } from "../model/roles.ts";

const holders = vi.hoisted(() => ({
  session: null as Actor | null,
  hired: 0,
  code: 35,
}));

vi.mock("../../platform/public.ts", async () => {
  const actual = await vi.importActual<typeof import("../../platform/public.ts")>(
    "../../platform/public.ts",
  );
  return {
    ...actual,
    readSession: async () => holders.session,
    createCredentialUser: async () => {
      holders.hired += 1;
      return { userId: `user-hired-${holders.hired}` };
    },
    allocateCode: async () => {
      holders.code += 1;
      return { code: `NV-${String(holders.code).padStart(5, "0")}`, series: "NV", value: holders.code };
    },
  };
});

import {
  createEmployeeMaster,
  deactivateEmployeeMaster,
  employeeHistory,
  updateEmployeeRole,
} from "./employee-master.ts";
import { listEmployees } from "./employee.ts";

const root = path.resolve(import.meta.dirname, "../../../..");

function signIn(userId: string): void {
  holders.session = { userId, phone: null, name: userId };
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
  db.exec("begin");
  for (const name of files) {
    const sql = readFileSync(path.join(directory, name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
  db.exec("commit");
}

function insertEmployee(
  db: DatabaseSync,
  row: { id: string; code: string; name: string; phone: string; role: Role; status?: string },
): void {
  db.exec(
    `insert into "user" (id, name, email, email_verified, created_at, updated_at) values ('user-${row.id}', '${row.name}', '${row.id}@x.invalid', 0, 0, 0)`,
  );
  db.exec(
    "insert into employee (id, code, name, phone, role, must_change_password, user_id, status, created_at) values (" +
      `'${row.id}', '${row.code}', '${row.name}', '${row.phone}', '${row.role}', 0, 'user-${row.id}', '${row.status ?? "active"}', 0)`,
  );
}

function openDatabase(): { db: DatabaseSync; env: Env } {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-employee-master-"));
  const db = new DatabaseSync(path.join(directory, "employee.sqlite"));
  applyMigrations(db);
  db.exec("pragma foreign_keys = off");
  for (let hired = 1; hired <= 6; hired += 1) {
    db.exec(
      `insert into "user" (id, name, email, email_verified, created_at, updated_at) values ('user-hired-${hired}', 'Hired ${hired}', 'hired-${hired}@x.invalid', 0, 0, 0)`,
    );
  }
  insertEmployee(db, { id: "director", code: "NV-00001", name: "Giam doc", phone: "0901000003", role: "director" });
  insertEmployee(db, { id: "manager", code: "NV-00002", name: "Quan ly", phone: "0901000005", role: "workshop_manager" });
  insertEmployee(db, { id: "accountant", code: "NV-00003", name: "Ke toan", phone: "0901000002", role: "accountant" });
  insertEmployee(db, { id: "sales", code: "NV-00004", name: "Kinh doanh", phone: "0901000004", role: "sales" });
  insertEmployee(db, { id: "target", code: "NV-00010", name: "Tho viec", phone: "0901000010", role: "worker" });
  return { db, env: envFor(db) };
}

function request(method: string, url: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function readError(response: Response): Promise<string> {
  return ((await response.json()) as { error?: string }).error ?? "";
}

function count(db: DatabaseSync, table: string, where = ""): number {
  const row = db.prepare(`select count(*) as total from ${table} ${where}`).get() as {
    total: number;
  };
  return Number(row.total);
}

describe("employee master", () => {
  let db: DatabaseSync;
  let env: Env;

  beforeEach(() => {
    holders.hired = 0;
    holders.code = 35;
    ({ db, env } = openDatabase());
  });

  it("the director hires with the next NV code and one log row", async () => {
    signIn("user-director");
    const response = await createEmployeeMaster(
      env,
      request("POST", "http://local/api/access/employees", {
        name: "Tho moi",
        phone: "0901000020",
        role: "technician",
      }),
    );
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      employee: { id: string; code: string; role: string; status: string };
    };
    expect(body.employee.code).toBe("NV-00036");
    expect(body.employee.status).toBe("active");
    const stored = db
      .prepare("select must_change_password from employee where phone = '0901000020'")
      .get() as { must_change_password: number };
    expect(stored.must_change_password).toBe(1);
    expect((await listChanges(env, "employee", body.employee.id)).length).toBe(1);
  });

  it("the workshop manager and the accountant hire, sales is refused", async () => {
    signIn("user-manager");
    const first = await createEmployeeMaster(
      env,
      request("POST", "http://local/api/access/employees", {
        name: "Tho xuong",
        phone: "0901000021",
        role: "worker",
      }),
    );
    expect(first.status).toBe(201);
    signIn("user-accountant");
    const second = await createEmployeeMaster(
      env,
      request("POST", "http://local/api/access/employees", {
        name: "Thu quy",
        phone: "0901000022",
        role: "sales",
      }),
    );
    expect(second.status).toBe(201);
    signIn("user-sales");
    const third = await createEmployeeMaster(
      env,
      request("POST", "http://local/api/access/employees", {
        name: "Kinh doanh moi",
        phone: "0901000023",
        role: "worker",
      }),
    );
    expect(third.status).toBe(403);
    expect(await readError(third)).toBe("no_permission");
  });

  it("a hire with a taken phone, a second role, or the director chair is refused", async () => {
    signIn("user-director");
    const duplicate = await createEmployeeMaster(
      env,
      request("POST", "http://local/api/access/employees", {
        name: "Trung so",
        phone: "0901000010",
        role: "worker",
      }),
    );
    expect(duplicate.status).toBe(409);
    expect(await readError(duplicate)).toBe("duplicate_phone");
    expect(count(db, "employee", "where phone = '0901000010'")).toBe(1);
    for (const [body, error] of [
      [{ name: "Hai vai", phone: "0901000030", role: "worker", roles: ["worker", "sales"] }, "second_role"],
      [{ name: "Giam doc moi", phone: "0901000031", role: "director" }, "director_not_assignable"],
      [{ name: "Vai la", phone: "0901000032", role: "owner" }, "invalid_role"],
      [{ name: "", phone: "0901000033", role: "worker" }, "invalid_employee_name"],
      [{ name: "Thieu so", phone: "", role: "worker" }, "invalid_employee_phone"],
    ] as const) {
      const refused = await createEmployeeMaster(
        env,
        request("POST", "http://local/api/access/employees", body),
      );
      expect(refused.status).toBe(400);
      expect(await readError(refused)).toBe(error);
    }
    expect(count(db, "employee")).toBe(5);
  });

  it("a role move writes one log row, a no-op writes none", async () => {
    signIn("user-director");
    const moved = await updateEmployeeRole(
      env,
      request("PATCH", "http://local/api/access/employees/target", { role: "technician" }),
      "target",
    );
    expect(moved.status).toBe(200);
    const body = (await moved.json()) as { employee: { role: string }; changed: number };
    expect(body.employee.role).toBe("technician");
    expect(body.changed).toBe(1);
    expect((await listChanges(env, "employee", "target")).length).toBe(1);
    const same = await updateEmployeeRole(
      env,
      request("PATCH", "http://local/api/access/employees/target", { role: "technician" }),
      "target",
    );
    expect(((await same.json()) as { changed: number }).changed).toBe(0);
    expect((await listChanges(env, "employee", "target")).length).toBe(1);
    signIn("user-sales");
    const refused = await updateEmployeeRole(
      env,
      request("PATCH", "http://local/api/access/employees/target", { role: "sales" }),
      "target",
    );
    expect(refused.status).toBe(403);
    signIn("user-director");
    const missing = await updateEmployeeRole(
      env,
      request("PATCH", "http://local/api/access/employees/gone", { role: "sales" }),
      "gone",
    );
    expect(missing.status).toBe(404);
  });

  it("offboard leaves the row inactive with one log row", async () => {
    signIn("user-accountant");
    const gone = await deactivateEmployeeMaster(
      env,
      { method: "POST", url: "http://local/api/access/employees/target/deactivate" } as Request,
      "target",
    );
    expect(gone.status).toBe(200);
    const body = (await gone.json()) as { employee: { status: string }; changed: number };
    expect(body.employee.status).toBe("inactive");
    expect(body.changed).toBe(1);
    expect((await listChanges(env, "employee", "target")).length).toBe(1);
    const again = await deactivateEmployeeMaster(
      env,
      { method: "POST", url: "http://local/api/access/employees/target/deactivate" } as Request,
      "target",
    );
    expect(((await again.json()) as { changed: number }).changed).toBe(0);
    expect((await listChanges(env, "employee", "target")).length).toBe(1);
    signIn("user-sales");
    const refused = await deactivateEmployeeMaster(
      env,
      { method: "POST", url: "http://local/api/access/employees/target/deactivate" } as Request,
      "target",
    );
    expect(refused.status).toBe(403);
  });

  it("history shows the hire, the move, and the offboard", async () => {
    signIn("user-director");
    await updateEmployeeRole(
      env,
      request("PATCH", "http://local/api/access/employees/target", { role: "technician" }),
      "target",
    );
    await deactivateEmployeeMaster(
      env,
      { method: "POST", url: "http://local/api/access/employees/target/deactivate" } as Request,
      "target",
    );
    const history = await employeeHistory(
      env,
      { method: "GET", url: "http://local/api/access/employees/target/history" } as Request,
      "target",
    );
    expect(history.status).toBe(200);
    const fields = ((await history.json()) as { history: { field: string }[] }).history.map(
      (row) => row.field,
    );
    expect(fields).toEqual(["status", "role"]);
  });

  it("the accountant and the workshop manager list, sales cannot", async () => {
    signIn("user-accountant");
    const seen = await listEmployees(env, { method: "GET", url: "http://local/x" } as Request);
    expect(seen.status).toBe(200);
    signIn("user-manager");
    const managed = await listEmployees(env, { method: "GET", url: "http://local/x" } as Request);
    expect(managed.status).toBe(200);
    signIn("user-sales");
    const refused = await listEmployees(env, { method: "GET", url: "http://local/x" } as Request);
    expect(refused.status).toBe(403);
  });
});
