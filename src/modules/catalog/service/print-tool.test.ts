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
  updatePrintToolMaster,
} from "./print-tool.ts";

const root = path.resolve(import.meta.dirname, "../../../..");
const PARTNER_ID = "partner-1";
const OTHER_CUSTOMER_ID = "partner-3";
const SUPPLIER_ID = "partner-2";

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
  db.exec(
    "insert into partner (id, code, name, is_customer, customer_payment_mode, is_supplier, supplier_kind, supplier_payment_mode, status, created_at, updated_at) " +
      "values ('partner-2', 'DT-00002', 'Chi An', 0, null, 1, 'material', 'prepaid', 'active', 0, 0)",
  );
  db.exec(
    "insert into partner (id, code, name, is_customer, customer_payment_mode, is_supplier, status, created_at, updated_at) " +
      "values ('partner-3', 'DT-00003', 'Binh Minh', 1, 'postpaid', 0, 'active', 0, 0)",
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
  code: "G4010806",
  product: "Túi cà phê 250g",
  partnerId: PARTNER_ID,
  location: "vanphat",
};

function insertCarried(db: DatabaseSync): string {
  db.exec(
    "insert into print_tool (id, code, partner_id, product, location, created_at, updated_at) " +
      "values ('carried-1', 'G9000001', null, 'Túi mì gói', 'kien_tam', 0, 0)",
  );
  return "carried-1";
}

async function readError(response: Response): Promise<string> {
  const payload = (await response.json()) as { error?: string };
  return payload.error ?? "";
}

async function readId(response: Response): Promise<string> {
  const payload = (await response.json()) as { printTool: { id: string } };
  return payload.printTool.id;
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

  it("stores the engraving code, the product, the customer and the location", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    expect(created.status).toBe(201);
    const body = (await created.json()) as {
      printTool: {
        id: string;
        code: string;
        product: string;
        partnerId: string;
        location: string;
      };
    };
    expect(body.printTool).toEqual({
      id: expect.any(String),
      code: "G4010806",
      product: "Túi cà phê 250g",
      partnerId: PARTNER_ID,
      location: "vanphat",
    });
    const stored = db
      .prepare("select code, product, partner_id, location from print_tool")
      .get() as {
      code: string;
      product: string;
      partner_id: string;
      location: string;
    };
    expect(stored).toEqual({
      code: "G4010806",
      product: "Túi cà phê 250g",
      partner_id: PARTNER_ID,
      location: "vanphat",
    });
    expect(count(db, "print_tool")).toBe(1);
  });

  it("lists a carried row with no customer as a null customer", async () => {
    signIn("director");
    const carriedId = insertCarried(db);

    const listed = await listPrintToolMaster(
      env,
      new Request("http://local/api/catalog/print-tools"),
    );
    expect(listed.status).toBe(200);
    const body = (await listed.json()) as {
      printTools: {
        id: string;
        code: string;
        product: string;
        partnerId: string | null;
        location: string;
      }[];
    };
    expect(body.printTools).toEqual([
      {
        id: carriedId,
        code: "G9000001",
        product: "Túi mì gói",
        partnerId: null,
        location: "kien_tam",
      },
    ]);
  });

  it("refuses a create without a product name and writes no row", async () => {
    signIn("director");
    for (const product of [undefined, "", "   ", "T".repeat(201)]) {
      const response = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", { ...tool, product }),
      );
      expect(response.status).toBe(400);
      expect(await readError(response)).toBe("invalid_print_tool_product");
    }
    expect(count(db, "print_tool")).toBe(0);
    expect(await history("none")).toEqual([]);
  });

  it("accepts a product name of exactly 200 characters", async () => {
    signIn("director");
    const response = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", {
        ...tool,
        product: `T${"ú".repeat(199)}`,
      }),
    );
    expect(response.status).toBe(201);
    expect(count(db, "print_tool")).toBe(1);
  });

  it("refuses a create with no customer or with a partner that is not a customer", async () => {
    signIn("director");
    for (const partnerId of [undefined, "", "   ", SUPPLIER_ID, "missing"]) {
      const response = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", { ...tool, partnerId }),
      );
      expect(response.status).toBe(400);
      expect(await readError(response)).toBe("invalid_print_tool_customer");
    }
    expect(count(db, "print_tool")).toBe(0);
  });

  it("normalizes the code to uppercase, refuses a bad format, and refuses a duplicate regardless of case", async () => {
    signIn("director");
    const lower = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, code: "g4010806" }),
    );
    expect(lower.status).toBe(201);
    expect(((await lower.json()) as { printTool: { code: string } }).printTool.code).toBe(
      "G4010806",
    );

    for (const code of ["G4010806", "g4010806"]) {
      const duplicate = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", { ...tool, code }),
      );
      expect(duplicate.status).toBe(400);
      expect(await readError(duplicate)).toBe("duplicate_print_tool_code");
    }

    for (const code of ["   ", "G 40!", "<script>", "ß", "G".repeat(33)]) {
      const invalid = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", { ...tool, code }),
      );
      expect(invalid.status).toBe(400);
      expect(await readError(invalid)).toBe("invalid_print_tool_code");
    }
    expect(count(db, "print_tool")).toBe(1);
  });

  it("stores a hyphen in the code and uppercases the letters", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, code: "g401-0806" }),
    );
    expect(created.status).toBe(201);
    expect(((await created.json()) as { printTool: { code: string } }).printTool.code).toBe(
      "G401-0806",
    );
  });

  it("edits the code, writes nothing when the same code is saved again, and refuses another tool's code", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const id = await readId(created);

    const edited = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { code: "g401-0806" }),
      id,
    );
    expect(edited.status).toBe(200);
    expect(((await edited.json()) as { printTool: { code: string }; changed: number }).changed).toBe(
      1,
    );
    const codeLog = (await history(id)).map(({ field, before, after }) => ({ field, before, after }));
    expect(codeLog).toEqual([{ field: "code", before: "G4010806", after: "G401-0806" }]);

    const repeated = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { code: "G401-0806" }),
      id,
    );
    expect(repeated.status).toBe(200);
    expect(((await repeated.json()) as { changed: number }).changed).toBe(0);
    expect(await history(id)).toHaveLength(1);

    const other = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, code: "Z9999999" }),
    );
    expect(other.status).toBe(201);
    const clash = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { code: "z9999999" }),
      id,
    );
    expect(clash.status).toBe(400);
    expect(await readError(clash)).toBe("duplicate_print_tool_code");

    const invalid = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { code: "G 40!" }),
      id,
    );
    expect(invalid.status).toBe(400);
    expect(await readError(invalid)).toBe("invalid_print_tool_code");

    const stored = db
      .prepare("select code from print_tool where id = ?")
      .get(id) as { code: string };
    expect(stored.code).toBe("G401-0806");
    expect(await history(id)).toHaveLength(1);
  });

  it("refuses a location outside the five codes on create and edit", async () => {
    signIn("director");
    const response = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", { ...tool, location: "customer" }),
    );
    expect(response.status).toBe(400);
    expect(await readError(response)).toBe("invalid_print_tool_location");
    expect(count(db, "print_tool")).toBe(0);

    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const id = await readId(created);
    const edited = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { location: "customer" }),
      id,
    );
    expect(edited.status).toBe(400);
    expect(await readError(edited)).toBe("invalid_print_tool_location");
    const stored = db.prepare("select location from print_tool").get() as { location: string };
    expect(stored.location).toBe("vanphat");
    expect(await history(id)).toEqual([]);
  });

  it("writes one change-log row per changed field on an edit", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const id = await readId(created);

    const edited = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", {
        product: "Túi cà phê 500g",
        partnerId: OTHER_CUSTOMER_ID,
        location: "at_customer",
      }),
      id,
    );
    expect(edited.status).toBe(200);
    const body = (await edited.json()) as {
      printTool: { product: string; partnerId: string; location: string };
      changed: number;
    };
    expect(body.changed).toBe(3);
    expect(body.printTool).toEqual({
      id,
      code: "G4010806",
      product: "Túi cà phê 500g",
      partnerId: OTHER_CUSTOMER_ID,
      location: "at_customer",
    });

    const rows = (await history(id)).map(({ field, before, after }) => ({ field, before, after }));
    expect(rows.sort((left, right) => left.field.localeCompare(right.field))).toEqual([
      { field: "location", before: "vanphat", after: "at_customer" },
      { field: "partner_id", before: PARTNER_ID, after: OTHER_CUSTOMER_ID },
      { field: "product", before: "Túi cà phê 250g", after: "Túi cà phê 500g" },
    ]);
  });

  it("keeps a carried row blank on a location move, then gains its customer", async () => {
    signIn("director");
    const id = insertCarried(db);

    const moved = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { location: "trang_tin" }),
      id,
    );
    expect(moved.status).toBe(200);
    const stored = db.prepare("select partner_id, location from print_tool").get() as {
      partner_id: string | null;
      location: string;
    };
    expect(stored).toEqual({ partner_id: null, location: "trang_tin" });

    const gained = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { partnerId: PARTNER_ID }),
      id,
    );
    expect(gained.status).toBe(200);
    const after = db.prepare("select partner_id from print_tool").get() as {
      partner_id: string | null;
    };
    expect(after.partner_id).toBe(PARTNER_ID);
    expect(await history(id)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: "location", before: "kien_tam", after: "trang_tin" }),
        expect.objectContaining({ field: "partner_id", before: null, after: PARTNER_ID }),
      ]),
    );
  });

  it("refuses an edit that clears the product name or picks a non-customer", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const id = await readId(created);

    for (const product of ["", "   ", "T".repeat(201)]) {
      const response = await updatePrintToolMaster(
        env,
        request("PATCH", "http://local/api/catalog/print-tools/id", { product }),
        id,
      );
      expect(response.status).toBe(400);
      expect(await readError(response)).toBe("invalid_print_tool_product");
    }
    const supplier = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { partnerId: SUPPLIER_ID }),
      id,
    );
    expect(supplier.status).toBe(400);
    expect(await readError(supplier)).toBe("invalid_print_tool_customer");

    const stored = db.prepare("select product, partner_id from print_tool").get() as {
      product: string;
      partner_id: string;
    };
    expect(stored).toEqual({ product: "Túi cà phê 250g", partner_id: PARTNER_ID });
    expect(await history(id)).toEqual([]);
  });

  it("writes no change-log row for a save that changes nothing", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const id = await readId(created);

    const response = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", {
        product: tool.product,
        partnerId: tool.partnerId,
        location: tool.location,
      }),
      id,
    );
    expect(response.status).toBe(200);
    expect(((await response.json()) as { changed: number }).changed).toBe(0);
    expect(await history(id)).toEqual([]);
  });

  it("refuses a row that carries a plate", async () => {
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
    const id = await readId(created);
    const edited = await updatePrintToolMaster(
      env,
      request("PATCH", "http://local/api/catalog/print-tools/id", { kind: "plate" }),
      id,
    );
    expect(edited.status).toBe(400);
    expect(await readError(edited)).toBe("print_tool_is_cylinder");
    expect(count(db, "print_tool")).toBe(1);
    expect(await history(id)).toEqual([]);
  });

  it("refuses a receipt, a delivery, and a stock ledger entry for a print tool", async () => {
    signIn("director");
    const created = await createPrintToolMaster(
      env,
      request("POST", "http://local/api/catalog/print-tools", tool),
    );
    const id = await readId(created);

    for (const document of ["receipt", "delivery", "stock_ledger_entry"] as const) {
      const response = await postPrintToolStock(
        env,
        request("POST", "http://local/api/catalog/print-tools/stock", {
          document,
          printToolId: id,
          location: "kien_tam",
        }),
      );
      expect(response.status).toBe(400);
      expect(await readError(response)).toBe("print_tool_not_stock");
      expect(count(db, document)).toBe(0);
    }

    const stored = db.prepare("select location from print_tool").get() as { location: string };
    expect(stored.location).toBe("vanphat");
    expect(await history(id)).toEqual([]);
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
    const id = await readId(created);
    for (const role of ["sales", "warehouse", "technician"] as const) {
      signIn(role);
      const response = await updatePrintToolMaster(
        env,
        request("PATCH", "http://local/api/catalog/print-tools/id", { location: "trang_tin" }),
        id,
      );
      expect(response.status).toBe(403);
      expect(await readError(response)).toBe("no_permission");
    }
    expect(await history(id)).toEqual([]);
  });

  it("lets the director, the workshop manager, and the accountant save", async () => {
    const codes: string[] = [];
    let index = 1;
    for (const role of ["director", "workshop_manager", "accountant"] as const) {
      signIn(role);
      const code = `G401080${index++}`;
      const response = await createPrintToolMaster(
        env,
        request("POST", "http://local/api/catalog/print-tools", { ...tool, code }),
      );
      expect(response.status).toBe(201);
      const body = (await response.json()) as { printTool: { code: string } };
      codes.push(body.printTool.code);
    }
    expect(codes).toEqual(["G4010801", "G4010802", "G4010803"]);
    expect(count(db, "print_tool")).toBe(3);
  });
});
