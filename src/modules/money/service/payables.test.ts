import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { freshDatabase } from "../../../testing/db.ts";
import type { Role } from "../../access/public.ts";
import type { MoneyBoard } from "../../cash/public.ts";
import type { Actor, Env } from "../../platform/public.ts";

const holders = vi.hoisted(() => ({
  session: null as { actor: Actor; role: Role; employeeId: string } | null,
}));

vi.mock("./session.ts", async () => {
  const actual = await vi.importActual<typeof import("./session.ts")>("./session.ts");
  return { ...actual, sessionFor: async () => holders.session };
});

import { moneyBoard } from "./board.ts";
import { allocateVoucherToOrder, approveVoucher, createCashPaymentVoucher } from "./vouchers.ts";

const SUPPLIER = "supplier-film";
const OTHER = "supplier-other";
const SILK = "supplier-silk";

let db: DatabaseSync;
let env: Env;

function signIn(role: Role): void {
  holders.session = { actor: { userId: `user-${role}`, phone: null, name: role }, role, employeeId: `employee-${role}` };
}

function req(body?: unknown, method = "POST"): Request {
  return new Request("http://local/api/money", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function answered(response: Response): Promise<{ status: number; error?: string; [key: string]: unknown }> {
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, ...body };
}

function pay(amount: number, allocations: unknown[], partnerId = SUPPLIER) {
  return createCashPaymentVoucher(env, req({ category: "supplier_payment", partnerId, account: "cash", amount, allocations }));
}

async function postedPay(amount: number, allocations: unknown[], partnerId = SUPPLIER): Promise<string> {
  signIn("accountant");
  const created = (await (await pay(amount, allocations, partnerId)).json()) as {
    voucher?: { id: string; state: string };
  };
  if (created.voucher?.state !== "unapproved") throw new Error("expected an unapproved payment");
  signIn("director");
  const approved = await answered(await approveVoucher(env, req({}), created.voucher.id));
  if (approved.status !== 200) throw new Error(`expected approval, got ${approved.status}`);
  signIn("accountant");
  return created.voucher.id;
}

beforeEach(() => {
  ({ db, env } = freshDatabase("v3-payables-"));
  db.exec(
    `insert into partner (id, code, name, name_key, is_customer, is_supplier, supplier_kind, supplier_payment_mode, status, created_at, updated_at) values ` +
      `('${SUPPLIER}', 'DT-00001', 'NCC Mang', 'ncc mang', 0, 1, 'material', 'postpaid', 'active', 1, 1), ` +
      `('${OTHER}', 'DT-00002', 'NCC Khac', 'ncc khac', 0, 1, 'material', 'prepaid', 'active', 1, 1), ` +
      `('${SILK}', 'DT-00003', 'Xuong In', 'xuong in', 0, 1, 'silk', 'credit', 'active', 1, 1)`,
  );
  db.exec(
    `insert into purchase_order (id, code, origin, supplier_id, unit, vat_rate, invoiced, created_by, created_at, updated_at) values ` +
      `('po-1', 'PO-2611-001', 'stock', '${SUPPLIER}', 'van_phat', 8, 1, 'employee-accountant', 1, 1), ` +
      `('po-2', 'PO-2611-002', 'stock', '${SUPPLIER}', 'van_phat', 8, 0, 'employee-accountant', 2, 2)`,
  );
  db.exec(
    `insert into purchase_order_line (id, purchase_order_id, position, kind, material_id, name, unit, quantity_micros, unit_price, created_at, updated_at) values ` +
      `('pol-1', 'po-1', 1, 'plain_film', 'm1', 'PET 12', 'meter', 1000000000, 5000, 1, 1), ` +
      `('pol-2', 'po-2', 1, 'accessory', 'm2', 'Van', 'piece', 100000000, 1000, 2, 2)`,
  );
  db.exec(
    `update purchase_order set cancelled_at = 3 where id = 'po-2'`,
  );
  db.exec(
    `insert into print_job (id, code, supplier_id, state, invoiced, sent_at, created_by, created_at, updated_at) values ` +
      `('in-1', 'IN-2611-001', '${SILK}', 'closed', 0, 1, 'employee-accountant', 4, 4)`,
  );
  db.exec(
    `insert into print_job_line (id, print_job_id, position, sales_order_id, sales_order_line_id, product_id, name, unit, sent_micros, returned_micros, damaged_micros, unit_price, created_at, updated_at) values ` +
      `('inl-1', 'in-1', 1, 'so-1', 'sol-1', 'p1', 'Tui NGCS', 'piece', 500000000, 490000000, 10000000, 1000, 4, 4)`,
  );
});

describe("supplier payables", () => {
  it("lists live PO and IN payables by supplier and nets posted payments", async () => {
    signIn("accountant");
    expect((await answered(await pay(400_000, [{ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 400_000 }]))).status).toBe(201);
    const response = await moneyBoard(env, req(undefined, "GET"));
    const draftBody = (await response.json()) as MoneyBoard;
    expect(draftBody.payables.total).toBe(5_000_000 + 490_000 + 400_000);

    await postedPay(400_000, [{ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 400_000 }]);
    const posted = await moneyBoard(env, req(undefined, "GET"));
    const body = (await posted.json()) as MoneyBoard;
    expect(body.payables.total).toBe(5_000_000 + 490_000);
    const film = body.payables.partners.find((partner) => partner.partnerId === SUPPLIER);
    expect(film).toEqual(
      expect.objectContaining({ supplierKind: "material", paymentMode: "postpaid", totalBilled: 5_400_000, totalPaid: 400_000, payable: 5_000_000 }),
    );
    expect(film?.documents).toEqual([
      expect.objectContaining({ id: "po-1", referenceType: "purchase_order", summary: "PET 12", received: false, invoiced: true, paid: 400_000 }),
    ]);
    const silk = body.payables.partners.find((partner) => partner.partnerId === SILK);
    expect(silk?.documents).toEqual([expect.objectContaining({ id: "in-1", received: true, amount: 490_000 })]);
  });

  it("refuses allocations above the document amount, on cancelled documents, and on other suppliers", async () => {
    signIn("accountant");
    const over = await answered(await pay(5_500_000, [{ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 5_500_000 }]));
    expect(over.error).toBe("allocation_exceeds_payable");
    const cancelled = await answered(await pay(10_000, [{ referenceType: "purchase_order", referenceId: "po-2", allocatedAmount: 10_000 }]));
    expect(cancelled.error).toBe("invalid_allocation");
    const foreign = await answered(await pay(10_000, [{ referenceType: "print_job", referenceId: "in-1", allocatedAmount: 10_000 }]));
    expect(foreign.error).toBe("invalid_allocation");
    const missing = await answered(await pay(10_000, [{ referenceType: "purchase_order", referenceId: "po-x", allocatedAmount: 10_000 }]));
    expect(missing.error).toBe("invalid_reference");

    const full = await answered(await pay(5_000_000, [{ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 5_000_000 }]));
    expect(full.status).toBe(201);
    signIn("director");
    expect((await answered(await approveVoucher(env, req({}), (full.voucher as { id: string }).id))).status).toBe(200);
    signIn("accountant");
    const second = await answered(await pay(500_000, [{ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 500_000 }]));
    expect(second.error).toBe("allocation_exceeds_payable");
  });

  it("refuses a malformed allocation list instead of clearing it", async () => {
    signIn("accountant");
    const bad = await answered(
      await createCashPaymentVoucher(env, req({ category: "supplier_payment", partnerId: SUPPLIER, account: "cash", amount: 10_000, allocations: null })),
    );
    expect(bad.error).toBe("invalid_allocation");
  });

  it("allocates a posted unallocated supplier payment later", async () => {
    signIn("accountant");
    const created = await answered(await pay(300_000, []));
    expect(created.status).toBe(201);
    const voucher = created.voucher as { id: string; state: string };
    expect(voucher.state).toBe("unapproved");
    const blocked = await answered(
      await allocateVoucherToOrder(env, req({ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 300_000 }), voucher.id),
    );
    expect(blocked.error).toBe("invalid_voucher_state");
    signIn("director");
    expect((await answered(await approveVoucher(env, req({}), voucher.id))).status).toBe(200);
    signIn("accountant");
    const allocated = await answered(
      await allocateVoucherToOrder(env, req({ referenceType: "print_job", referenceId: "in-1", allocatedAmount: 300_000 }), voucher.id),
    );
    expect(allocated.error).toBe("invalid_allocation");
    const own = await answered(
      await allocateVoucherToOrder(env, req({ referenceType: "purchase_order", referenceId: "po-1", allocatedAmount: 300_000 }), voucher.id),
    );
    expect(own.status).toBe(200);
    expect((own.voucher as { lines: { referenceCode: string }[] }).lines).toEqual([
      expect.objectContaining({ referenceCode: "PO-2611-001" }),
    ]);
  });
});
