import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Role } from "../../access/public.ts";
import type { Actor, Env } from "../../platform/public.ts";

const holders = vi.hoisted(() => ({
  session: null as { actor: Actor; role: Role; employeeId: string } | null,
}));

vi.mock("./session.ts", async () => {
  const actual = await vi.importActual<typeof import("./session.ts")>("./session.ts");
  return {
    ...actual,
    sessionFor: async () => holders.session,
  };
});

import { blowingBoard } from "./blowing.ts";
import { closeBlowingMonth, readBlowingClose } from "./blowing-close.ts";
import {
  approveVoucher,
  cancelVoucher,
  createCashReceiptVoucher,
  unlinkVoucherLine,
  updateDraftVoucher,
} from "./vouchers.ts";

const root = path.resolve(import.meta.dirname, "../../../..");

const SELLER = "employee-sales";
const CUSTOMER = "customer-1";
const ORDER_1 = "order-1";

const NOW = new Date("2026-11-11T03:00:00.000Z");
const SEPT = new Date("2026-09-15T03:00:00.000Z");
const SEPT_EPOCH = Math.floor(Date.parse("2026-09-20T03:00:00.000Z") / 1000);

type CloseBody = {
  month: string;
  revenue: number;
  cost: number;
  result: number;
  vpShare: number;
  tnShare: number;
  closedBy: string;
  closedAt: string;
};

function signIn(role: Role, employeeId = `employee-${role}`): void {
  holders.session = {
    actor: { userId: `user-${role}`, phone: null, name: role },
    role,
    employeeId,
  };
}

function envFor(db: DatabaseSync): Env {
  return {
    DB: {
      prepare(sql: string) {
        const statement = db.prepare(sql);
        const columns = statement.columns().map((column) => column.name);
        const bound = (...values: never[]) => ({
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
            const rows = statement.all(...values) as Record<string, unknown>[];
            return rows.map((row) => columns.map((name) => row[name]));
          },
        });
        const unbound = bound();
        return {
          bind: (...params: unknown[]) => bound(...(params as never[])),
          first: unbound.first,
          all: unbound.all,
          run: unbound.run,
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

function postClose(body: unknown): Request {
  return new Request("http://local/api/money/blowing/close", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function getClose(month: string | null): Request {
  const url =
    month === null
      ? "http://local/api/money/blowing/close"
      : `http://local/api/money/blowing/close?month=${month}`;
  return new Request(url, { method: "GET" });
}

function voucherReq(body?: unknown, method = "POST"): Request {
  return new Request("http://local/api/money/vouchers", {
    method,
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function readClose(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    close?: CloseBody;
    error?: string;
  };
  return { status: response.status, ...data };
}

async function readVoucher(response: Response) {
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    voucher?: { id: string; state: string; lines: { id: string }[] };
  };
  return { status: response.status, ...data };
}

function voucherCount(db: DatabaseSync): number {
  const row = db.prepare("select count(*) as total from cash_voucher").get() as {
    total: number;
  };
  return Number(row.total);
}

describe("blowing month close", () => {
  let db: DatabaseSync;
  let env: Env;

  beforeEach(() => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "v3-money-close-"));
    db = new DatabaseSync(path.join(directory, "money.sqlite"));
    applyMigrations(db);
    db.exec("pragma foreign_keys = on");
    env = envFor(db);
    db.exec(
      `insert into partner (id, code, name, name_key, is_customer, customer_payment_mode, salesperson_id, is_supplier, status, created_at, updated_at) values ` +
        `('${CUSTOMER}', 'DT-00001', 'Khach A', 'khach a', 1, 'prepaid', '${SELLER}', 0, 'active', 1, 1)`,
    );
    db.exec(
      `insert into sales_order (id, code, customer_id, payment_mode, vat_rate, state, created_at, updated_at) values ` +
        `('${ORDER_1}', 'DH-2609-001', '${CUSTOMER}', 'prepaid', 8, 'draft', 1, 1)`,
    );
  });

  it("profit 90.000.000 stores the split, creates no voucher, and leaves the fund unchanged", async () => {
    signIn("accountant");
    const seeded = await readVoucher(
      await createCashReceiptVoucher(
        env,
        voucherReq({ category: "other", account: "cash", amount: 1_000_000, unit: "blowing_machine" }),
        SEPT,
      ),
    );
    expect(seeded.status).toBe(201);
    const fundBefore = (await blowingBoard(env)).fund;
    const rowsBefore = voucherCount(db);

    const closed = await readClose(
      await closeBlowingMonth(env, postClose({ month: "2026-09", revenue: 90_000_000, cost: 0 }), NOW),
    );
    expect(closed.status).toBe(201);
    expect(closed.close).toMatchObject({
      month: "2026-09",
      revenue: 90_000_000,
      cost: 0,
      result: 90_000_000,
      vpShare: 45_000_000,
      tnShare: 45_000_000,
      closedBy: "employee-accountant",
    });
    expect(Number.isNaN(Date.parse(closed.close?.closedAt ?? ""))).toBe(false);

    expect((await blowingBoard(env)).fund).toBe(fundBefore);
    expect(voucherCount(db)).toBe(rowsBefore);

    const fetched = await readClose(await readBlowingClose(env, getClose("2026-09")));
    expect(fetched.status).toBe(200);
    expect(fetched.close).toEqual(closed.close);
  });

  it("profit 90.000.001 gives Van Phat the odd dong", async () => {
    signIn("accountant");
    const closed = await readClose(
      await closeBlowingMonth(
        env,
        postClose({ month: "2026-09", revenue: 90_000_001, cost: 0 }),
        NOW,
      ),
    );
    expect(closed.status).toBe(201);
    expect(closed.close).toMatchObject({
      result: 90_000_001,
      vpShare: 45_000_001,
      tnShare: 45_000_000,
    });
  });

  it("loss 80.000.000 stores negative shares", async () => {
    signIn("accountant");
    const closed = await readClose(
      await closeBlowingMonth(
        env,
        postClose({ month: "2026-09", revenue: 0, cost: 80_000_000 }),
        NOW,
      ),
    );
    expect(closed.status).toBe(201);
    expect(closed.close).toMatchObject({
      result: -80_000_000,
      vpShare: -40_000_000,
      tnShare: -40_000_000,
    });
  });

  it("loss 80.000.001 gives Van Phat the odd dong", async () => {
    signIn("accountant");
    const closed = await readClose(
      await closeBlowingMonth(
        env,
        postClose({ month: "2026-09", revenue: 0, cost: 80_000_001 }),
        NOW,
      ),
    );
    expect(closed.status).toBe(201);
    expect(closed.close).toMatchObject({
      result: -80_000_001,
      vpShare: -40_000_001,
      tnShare: -40_000_000,
    });
  });

  it("result 0 still writes the close row and locks the month", async () => {
    signIn("accountant");
    const closed = await readClose(
      await closeBlowingMonth(
        env,
        postClose({ month: "2026-09", revenue: 3_000_000, cost: 3_000_000 }),
        NOW,
      ),
    );
    expect(closed.status).toBe(201);
    expect(closed.close).toMatchObject({ result: 0, vpShare: 0, tnShare: 0 });

    const created = await readVoucher(
      await createCashReceiptVoucher(
        env,
        voucherReq({ category: "other", account: "cash", amount: 10_000, unit: "blowing_machine" }),
        SEPT,
      ),
    );
    expect(created.status).toBe(400);
    expect(created.error).toBe("settled_month_locked");
  });

  it("the second close refuses already_settled", async () => {
    signIn("accountant");
    const first = await readClose(
      await closeBlowingMonth(env, postClose({ month: "2026-09", revenue: 90_000_000, cost: 0 }), NOW),
    );
    expect(first.status).toBe(201);
    const second = await readClose(
      await closeBlowingMonth(env, postClose({ month: "2026-09", revenue: 1, cost: 0 }), NOW),
    );
    expect(second.status).toBe(400);
    expect(second.error).toBe("already_settled");
  });

  it("the current month and a malformed month refuse invalid_month", async () => {
    signIn("accountant");
    for (const month of ["2026-11", "2026-12", "2026-13", "sep-2026", ""]) {
      const refused = await readClose(
        await closeBlowingMonth(env, postClose({ month, revenue: 1, cost: 0 }), NOW),
      );
      expect(refused.status).toBe(400);
      expect(refused.error).toBe("invalid_month");
    }
    const badAmount = await readClose(
      await closeBlowingMonth(env, postClose({ month: "2026-09", revenue: -1, cost: 0 }), NOW),
    );
    expect(badAmount.status).toBe(400);
    expect(badAmount.error).toBe("invalid_close_amount");

    const missing = await readClose(await readBlowingClose(env, getClose(null)));
    expect(missing.status).toBe(400);
    expect(missing.error).toBe("invalid_month");
    const unclosed = await readClose(await readBlowingClose(env, getClose("2026-09")));
    expect(unclosed.status).toBe(404);
    expect(unclosed.error).toBe("month_not_closed");
  });

  it("a draft blowing voucher in the month refuses draft_voucher_exists", async () => {
    signIn("accountant");
    db.exec(
      `insert into cash_voucher (id, code, kind, category, account, unit, amount, state, created_by, created_at, updated_at) values ` +
        `('draft-1', 'PC-2609-901', 'pay', 'other', 'cash', 'blowing_machine', 500_000, 'draft', 'employee-accountant', ${SEPT_EPOCH}, ${SEPT_EPOCH})`,
    );
    const refused = await readClose(
      await closeBlowingMonth(env, postClose({ month: "2026-09", revenue: 90_000_000, cost: 0 }), NOW),
    );
    expect(refused.status).toBe(400);
    expect(refused.error).toBe("draft_voucher_exists");
  });

  it("create, post, edit, cancel, and unlink in the closed month refuse settled_month_locked", async () => {
    signIn("accountant");
    const posted = await readVoucher(
      await createCashReceiptVoucher(
        env,
        voucherReq({
          partnerId: CUSTOMER,
          orderId: ORDER_1,
          account: "cash",
          amount: 4_000_000,
          unit: "blowing_machine",
        }),
        SEPT,
      ),
    );
    expect(posted.status).toBe(201);
    const voucherId = posted.voucher?.id ?? "";

    const closed = await readClose(
      await closeBlowingMonth(env, postClose({ month: "2026-09", revenue: 90_000_000, cost: 0 }), NOW),
    );
    expect(closed.status).toBe(201);

    db.exec(
      `insert into cash_voucher (id, code, kind, category, partner_id, account, unit, amount, state, created_by, created_at, updated_at) values ` +
        `('draft-9', 'PT-2609-902', 'receive', 'customer_receipt', '${CUSTOMER}', 'cash', 'blowing_machine', 2_000_000, 'draft', 'employee-accountant', ${SEPT_EPOCH}, ${SEPT_EPOCH})`,
    );

    const created = await readVoucher(
      await createCashReceiptVoucher(
        env,
        voucherReq({ category: "other", account: "cash", amount: 10_000, unit: "blowing_machine" }),
        SEPT,
      ),
    );
    expect(created.status).toBe(400);
    expect(created.error).toBe("settled_month_locked");

    const approved = await readVoucher(await approveVoucher(env, voucherReq(), "draft-9", SEPT));
    expect(approved.status).toBe(400);
    expect(approved.error).toBe("settled_month_locked");

    const edited = await readVoucher(
      await updateDraftVoucher(env, voucherReq({ amount: 2_500_000 }), "draft-9", SEPT),
    );
    expect(edited.status).toBe(400);
    expect(edited.error).toBe("settled_month_locked");

    const cancelled = await readVoucher(
      await cancelVoucher(env, voucherReq({ reason: "sai thang" }), voucherId, SEPT),
    );
    expect(cancelled.status).toBe(400);
    expect(cancelled.error).toBe("settled_month_locked");

    const line = db
      .prepare("select id from cash_voucher_line where cash_voucher_id = ?")
      .get(voucherId) as { id: string };
    const unlinked = await readVoucher(
      await unlinkVoucherLine(env, voucherReq({ reason: "sai thang" }), line.id),
    );
    expect(unlinked.status).toBe(400);
    expect(unlinked.error).toBe("settled_month_locked");

    const stored = db.prepare("select state from cash_voucher where id = ?").get(voucherId) as {
      state: string;
    };
    expect(stored.state).toBe("posted");
    const remaining = db
      .prepare("select count(*) as total from cash_voucher_line where cash_voucher_id = ?")
      .get(voucherId) as { total: number };
    expect(Number(remaining.total)).toBe(1);
  });
});
