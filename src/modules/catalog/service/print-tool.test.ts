import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Role } from "../../access/public.ts";
import { listChanges, type Actor, type Env } from "../../platform/public.ts";

const holders = vi.hoisted(() => ({
  session: null as { actor: Actor; role: Role } | null,
}));

vi.mock("./session.ts", async () => {
  const actual = await vi.importActual<typeof import("./session.ts")>("./session.ts");
  return {
    ...actual,
    sessionFor: async () => holders.session,
  };
});

import {
  createPrintToolMaster,
  listPrintToolMaster,
  postPrintToolStock,
  printToolHistory,
  updatePrintToolMaster,
} from "./print-tool.ts";

const root = path.resolve(import.meta.dirname, "../../../..");
const PARTNER_ID = "partner-1";

function signIn(role: Role): void {
  holders.session = {
    actor: { userId: `user-${role}`, phone: null, name: role },
    role,
  };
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
  for (const name of files) {
    const sql = readFileSync(path.join(directory, name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
}

function count(db: DatabaseSync, table: string, where = ""): number {
  const row = db.prepare(`select count(*) as total from ${table} ${where}`).get() as {
    total: number;
  };
  return Number(row.total);
}

function openDatabase(): { db: DatabaseSync; env: Env } {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-print-tool-"));
  const db = new DatabaseSync(path.join(directory, "print-tool.sqlite"));
  applyMigrations(db);
  db.exec("pragma foreign_keys = on");
  db.exec(
    "insert into partner (id, code, name, is_customer, customer_payment_mode, is_supplier, status, created_at, updated_at) " +
      "values ('partner-1', 'DT-00001', 'An Phat', 1, 'prepaid', 0, 'active', 0, 0)",
  );
  db.exec("create table receipt (id text primary key)");
  db.exec("create table delivery (id text primary key)");
  db.exec("create table stock_ledger_entry (id text primary key)");
  return { db, env: envFor(db) };
}

function request(method: string, url: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const tool = {
  partnerId: PARTNER_ID,
  quantity: 4,
  unitPrice: 2_500_000,
  location: "vanphat",
};

async function readError(response: Response): Promise<string> {
  const payload = (await response.json()) as { error?: string };
  return payload.error ?? "";
}

describe("print tool master", () => {
  let db: DatabaseSync;
  let env: Env;

  function history(printToolId: string) {
    return listChanges(env, "print_tool", printToolId);
  }

  beforeEach(() => {
    holders.session = null;
    const opened = openDatabase();
    db = opened.db;
    env = opened.env;
  });

  it("stores a cylinder unpaid, then a move overwrites the last location and writes one change-log row", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, paid: 1, code: "CTI-99999" }),
    );
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as {
      printTool: { id: string; code: string; location: string; paid: boolean };
    };
    expect(createdBody.printTool.code).toBe("CTI-00001");
    expect(createdBody.printTool.paid).toBe(false);
    expect(createdBody.printTool.location).toBe("vanphat");
    const stored = db.prepare("select code, location, paid from print_tool").get() as {
      code: string;
      location: string;
      paid: number;
    };
    expect(stored).toEqual({ code: "CTI-00001", location: "vanphat", paid: 0 });

    const moved = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", {
        location: "at_customer",
        paid: 1,
        code: "CTI-99999",
      }),
      createdBody.printTool.id,
    );
    expect(moved.status).toBe(200);
    const after = db.prepare("select code, location, paid from print_tool").get() as {
      code: string;
      location: string;
      paid: number;
    };
    expect(after).toEqual({ code: "CTI-00001", location: "at_customer", paid: 0 });
    expect(count(db, "print_tool")).toBe(1);
    expect(await history(createdBody.printTool.id)).toEqual([
      {
        actorId: "user-director",
        actorName: null,
        field: "location",
        before: "vanphat",
        after: "at_customer",
        at: expect.any(Number),
      },
    ]);
  });

  it("lets the director, the workshop manager, and the accountant save", async () => {
    const codes: string[] = [];
    for (const role of ["director", "workshop_manager", "accountant"] as const) {
      signIn(role);
      const response = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", tool),
      );
      expect(response.status).toBe(201);
      const body = (await response.json()) as { printTool: { code: string } };
      codes.push(body.printTool.code);
    }
    expect(codes).toEqual(["CTI-00001", "CTI-00002", "CTI-00003"]);
    expect(count(db, "print_tool")).toBe(3);
  });

  it("refuses a location outside the five codes on create and spends no CTI code", async () => {
    signIn("director");
    const response = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, location: "customer" }),
    );
    expect(response.status).toBe(400);
    expect(await readError(response)).toBe("invalid_print_tool_location");
    expect(count(db, "print_tool")).toBe(0);
    const saved = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const savedBody = (await saved.json()) as { printTool: { code: string } };
    expect(savedBody.printTool.code).toBe("CTI-00001");
  });

  it("refuses a location outside the five codes on edit and writes no change-log row", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const createdBody = (await created.json()) as { printTool: { id: string } };

    const response = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { location: "customer" }),
      createdBody.printTool.id,
    );
    expect(response.status).toBe(400);
    expect(await readError(response)).toBe("invalid_print_tool_location");
    const stored = db.prepare("select location from print_tool").get() as { location: string };
    expect(stored.location).toBe("vanphat");
    expect(count(db, "print_tool")).toBe(1);
    expect(await history(createdBody.printTool.id)).toEqual([]);
    const next = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, location: "trang_tin" }),
    );
    const nextBody = (await next.json()) as { printTool: { code: string } };
    expect(nextBody.printTool.code).toBe("CTI-00002");
  });

  it("refuses a receipt, a delivery, and a stock ledger entry for a print tool", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const createdBody = (await created.json()) as { printTool: { id: string } };

    for (const document of ["receipt", "delivery", "stock_ledger_entry"] as const) {
      const response = await postPrintToolStock(
        env,
        request("POST", "http://local/api/catalog/print-tools/stock", {
          document,
          printToolId: createdBody.printTool.id,
          location: "kien_tam",
        }),
      );
      expect(response.status).toBe(400);
      expect(await readError(response)).toBe("print_tool_not_stock");
      expect(count(db, document)).toBe(0);
    }

    const stored = db.prepare("select location from print_tool").get() as { location: string };
    expect(stored.location).toBe("vanphat");
    expect(count(db, "print_tool")).toBe(1);
    expect(await history(createdBody.printTool.id)).toEqual([]);
  });

  it("refuses a save from sales, the warehouse, and a technician", async () => {
    for (const role of ["sales", "warehouse", "technician"] as const) {
      signIn(role);
      const response = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", tool),
      );
      expect(response.status).toBe(403);
      expect(await readError(response)).toBe("no_permission");
    }
    expect(count(db, "print_tool")).toBe(0);

    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const createdBody = (await created.json()) as { printTool: { id: string; code: string } };
    expect(createdBody.printTool.code).toBe("CTI-00001");
    for (const role of ["sales", "warehouse", "technician"] as const) {
      signIn(role);
      const response = await updatePrintToolMaster(
        env,
        request("PATCH", "http://local/api/catalog/print-tools/id", { location: "trang_tin" }),
        createdBody.printTool.id,
      );
      expect(response.status).toBe(403);
      expect(await readError(response)).toBe("no_permission");
    }
    const stored = db.prepare("select code, location from print_tool").get() as {
      code: string;
      location: string;
    };
    expect(stored).toEqual({ code: "CTI-00001", location: "vanphat" });
    expect(await history(createdBody.printTool.id)).toEqual([]);
  });

  it("refuses a row that carries a plate and spends no CTI code", async () => {
    signIn("director");
    const response = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, kind: "plate" }),
    );
    expect(response.status).toBe(400);
    expect(await readError(response)).toBe("print_tool_is_cylinder");
    expect(count(db, "print_tool")).toBe(0);

    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const createdBody = (await created.json()) as { printTool: { id: string; code: string } };
    expect(createdBody.printTool.code).toBe("CTI-00001");
    const edited = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { kind: "plate" }),
      createdBody.printTool.id,
    );
    expect(edited.status).toBe(400);
    expect(await readError(edited)).toBe("print_tool_is_cylinder");
    const stored = db.prepare("select location from print_tool").get() as { location: string };
    expect(stored.location).toBe("vanphat");
    expect(count(db, "print_tool")).toBe(1);
    expect(await history(createdBody.printTool.id)).toEqual([]);
  });

  it("lists the row after a move and returns that one change-log row", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const createdBody = (await created.json()) as { printTool: { id: string } };
    const moved = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { location: "tue_nhi" }),
      createdBody.printTool.id,
    );
    expect(moved.status).toBe(200);

    const listed = await listPrintToolMaster(
      env,
      new Request("http://local/api/catalog/print-tools"),
    );
    expect(listed.status).toBe(200);
    const listedBody = (await listed.json()) as {
      printTools: { code: string; location: string; paid: boolean; quantity: number; unitPrice: number }[];
    };
    expect(listedBody.printTools).toEqual([
      {
        id: createdBody.printTool.id,
        code: "CTI-00001",
        partnerId: PARTNER_ID,
        quantity: 4,
        unitPrice: 2_500_000,
        location: "tue_nhi",
        paid: false,
      },
    ]);

    const logged = await printToolHistory(
      env,
      new Request("http://local/api/catalog/print-tools/id/history"),
      createdBody.printTool.id,
    );
    expect(logged.status).toBe(200);
    const loggedBody = (await logged.json()) as {
      history: { field: string; before: string; after: string }[];
    };
    expect(loggedBody.history).toEqual([
      expect.objectContaining({ field: "location", before: "vanphat", after: "tue_nhi" }),
    ]);
  });
});
