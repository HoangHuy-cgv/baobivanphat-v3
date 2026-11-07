import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Role } from "../../access/public.ts";
import type { Actor, Env } from "../../platform/public.ts";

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

import { createPartnerMaster } from "./partners.ts";

const root = path.resolve(import.meta.dirname, "../../../..");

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

function openDatabase(): { db: DatabaseSync; env: Env } {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-partner-code-"));
  const db = new DatabaseSync(path.join(directory, "partner.sqlite"));
  applyMigrations(db);
  db.exec("pragma foreign_keys = on");
  return { db, env: envFor(db) };
}

function request(body: unknown): Request {
  return new Request("http://local/api/catalog/partners", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function partnerCount(db: DatabaseSync): number {
  const row = db.prepare("select count(*) as total from partner").get() as { total: number };
  return Number(row.total);
}

const customer = { name: "Công ty An Phát", roles: ["customer"] };
const supplier = {
  name: "Xưởng Minh Long",
  roles: ["supplier"],
  supplierKind: "material",
  supplierPaymentMode: "postpaid",
};

async function readError(response: Response): Promise<string> {
  const payload = (await response.json()) as { error?: string };
  return payload.error ?? "";
}

describe("partner create spends no DT code on a refusal", () => {
  let db: DatabaseSync;
  let env: Env;

  beforeEach(() => {
    holders.session = null;
    const opened = openDatabase();
    db = opened.db;
    env = opened.env;
  });

  it("lets the Director create a both-role partner and refuses other roles with no code spent", async () => {
    const both = {
      ...supplier,
      roles: ["customer", "supplier"],
      customerPaymentMode: "postpaid",
      supplierPaymentMode: "postpaid",
    };
    for (const role of ["accountant", "sales"] as const) {
      signIn(role);
      const refused = await createPartnerMaster(env, request({ ...both, name: `Hai vai ${role}` }));
      expect(refused.status).toBe(403);
      expect(await readError(refused)).toBe("no_permission");
    }
    expect(partnerCount(db)).toBe(0);

    signIn("director");
    const created = await createPartnerMaster(env, request({ ...both, name: "Tuệ Nhi" }));
    expect(created.status).toBe(201);
    expect(partnerCount(db)).toBe(1);
  });

  it("keeps the next code when a create answers 400 or 403", async () => {
    signIn("director");
    const created = await createPartnerMaster(env, request(customer));
    expect(created.status).toBe(201);
    const createdBody = (await created.json()) as { partner: { code: string } };
    expect(createdBody.partner.code).toBe("DT-00001");
    expect(partnerCount(db)).toBe(1);

    const refused: { role: Role; body: unknown; status: number; error: string }[] = [
      { role: "director", body: { name: "Không vai", roles: [] }, status: 400, error: "no_role" },
      { role: "sales", body: supplier, status: 403, error: "no_permission" },
      {
        role: "accountant",
        body: {
          ...supplier,
          name: "Hai vai kế toán",
          roles: ["customer", "supplier"],
          customerPaymentMode: "postpaid",
        },
        status: 403,
        error: "no_permission",
      },
      {
        role: "accountant",
        body: { ...supplier, supplierKind: "cylinder" },
        status: 400,
        error: "invalid_supplier_kind",
      },
      {
        role: "accountant",
        body: { ...supplier, supplierPaymentMode: "net30" },
        status: 400,
        error: "invalid_payment_mode",
      },
      {
        role: "accountant",
        body: { ...supplier, supplierKind: "silk", supplierPaymentMode: "prepaid" },
        status: 400,
        error: "supplier_silk_needs_postpaid",
      },
    ];

    for (const attempt of refused) {
      signIn(attempt.role);
      const response = await createPartnerMaster(env, request(attempt.body));
      expect(response.status).toBe(attempt.status);
      expect(await readError(response)).toBe(attempt.error);
      expect(partnerCount(db)).toBe(1);
    }

    signIn("director");
    const next = await createPartnerMaster(env, request({ ...customer, name: "Công ty kế tiếp" }));
    expect(next.status).toBe(201);
    const nextBody = (await next.json()) as { partner: { code: string } };
    expect(nextBody.partner.code).toBe("DT-00002");
    expect(partnerCount(db)).toBe(2);
  });

  it("refuses a second partner whose name differs only in case or spacing", async () => {
    signIn("director");
    const first = await createPartnerMaster(env, request({ ...customer, name: "Công ty  An Phát" }));
    expect(first.status).toBe(201);
    const body = (await first.json()) as { partner: { name: string; code: string } };
    expect(body.partner.name).toBe("Công ty An Phát");
    expect(body.partner.code).toBe("DT-00001");

    const clash = await createPartnerMaster(env, request({ ...customer, name: "công ty an phát" }));
    expect(clash.status).toBe(409);
    expect(await readError(clash)).toBe("duplicate_name");
    expect(partnerCount(db)).toBe(1);

    const stored = db.prepare("select name_key from partner").get() as { name_key: string };
    expect(stored.name_key).toBe("công ty an phát");
  });
});
