import type { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it } from "vitest";

import { freshDatabase } from "../../../testing/db.ts";
import { resetBlowingMonthCloses, resetSupplierAllocations } from "../../cash/public.ts";
import type { Env } from "../../platform/public.ts";
import { listSupplierDocuments, resetSupplierDocuments } from "../../supply/public.ts";

let db: DatabaseSync;
let env: Env;

function count(table: string): number {
  return (db.prepare(`select count(*) as n from ${table}`).get() as { n: number }).n;
}

function seedSupplierLedger(): void {
  db.exec(
    `insert into purchase_order (id, code, origin, supplier_id, unit, vat_rate, invoiced, created_by, created_at, updated_at) values ` +
      `('po-1', 'PO-2611-001', 'stock', 'supplier-1', 'van_phat', 8, 0, 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into purchase_order_line (id, purchase_order_id, position, kind, material_id, name, unit, quantity_micros, unit_price, created_at, updated_at) values ` +
      `('pol-1', 'po-1', 1, 'plain_film', 'material-1', 'Mang PET', 'meter', 1000, 50000, 1, 1)`,
  );
  db.exec(
    `insert into receipt (id, code, purchase_order_id, state, posted_at, created_by, created_at, updated_at) values ` +
      `('receipt-1', 'PN-2611-001', 'po-1', 'receipt_done', 1, 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into receipt_line (id, receipt_id, purchase_order_line_id, quantity_micros, created_at) values ` +
      `('receipt-line-1', 'receipt-1', 'pol-1', 1000, 1)`,
  );
  db.exec(
    `insert into print_job (id, code, supplier_id, state, created_by, created_at, updated_at) values ` +
      `('job-1', 'IN-2611-001', 'supplier-2', 'job_draft', 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into print_job_line (id, print_job_id, position, sales_order_id, sales_order_line_id, product_id, name, unit, sent_micros, created_at, updated_at) values ` +
      `('job-line-1', 'job-1', 1, 'order-1', 'order-line-1', 'product-1', 'Tui in', 'piece', 500, 1, 1)`,
  );
}

function seedVouchers(): void {
  db.exec(
    `insert into cash_voucher (id, code, kind, category, partner_id, account, amount, state, created_by, created_at, updated_at) values ` +
      `('pay-1', 'PC-2611-001', 'pay', 'supplier_payment', 'supplier-1', 'cash', 50000, 'posted', 'employee-accountant', 1, 1), ` +
      `('receive-1', 'PT-2611-001', 'receive', 'customer_receipt', 'customer-1', 'cash', 50000, 'posted', 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into cash_voucher_line (id, cash_voucher_id, reference_type, reference_id, allocated_amount, created_at, updated_at) values ` +
      `('line-supplier', 'pay-1', 'purchase_order', 'po-1', 50000, 1, 1), ` +
      `('line-customer', 'receive-1', 'sales_order', 'order-1', 50000, 1, 1)`,
  );
}

beforeEach(() => {
  ({ db, env } = freshDatabase("v3-seed-reset-"));
});

describe("the dev seed supplier reset", () => {
  it("clears purchase orders, print jobs, and their children so the payable board reads empty", async () => {
    seedSupplierLedger();
    expect(await listSupplierDocuments(env)).toHaveLength(2);

    const cleared = await resetSupplierDocuments(env);

    expect(cleared).toEqual({ purchaseOrders: 1, printJobs: 1 });
    expect(await listSupplierDocuments(env)).toEqual([]);
    for (const table of ["purchase_order", "purchase_order_line", "receipt", "receipt_line", "print_job", "print_job_line"]) {
      expect(count(table), table).toBe(0);
    }
  });

  it("clears allocations to supplier documents and keeps customer receipt allocations", async () => {
    seedVouchers();

    await expect(resetSupplierAllocations(env)).resolves.toBe(1);

    expect(db.prepare("select id from cash_voucher_line").all()).toEqual([{ id: "line-customer" }]);
  });

  it("clears blowing month-close rows so a closed month cannot leak into a later spec", async () => {
    db.exec(
      `insert into blowing_month_close (month, revenue, cost, result, vp_share, tn_share, closed_by, closed_at) values ` +
        `('2026-11', 0, 0, 0, 0, 0, 'employee-director', 1)`,
    );

    await expect(resetBlowingMonthCloses(env)).resolves.toBe(1);

    expect(count("blowing_month_close")).toBe(0);
    await expect(resetBlowingMonthCloses(env)).resolves.toBe(0);
  });
});
