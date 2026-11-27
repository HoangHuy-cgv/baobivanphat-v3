import type { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it } from "vitest";

import { freshDatabase } from "../../../testing/db.ts";
import { resetCashDocuments } from "../../cash/public.ts";
import { resetInventoryDocuments } from "../../inventory/public.ts";
import type { Env } from "../../platform/public.ts";
import { listSupplierDocuments, resetStockLedgerEntries, resetSupplierDocuments } from "../../supply/public.ts";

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

function seedCashDocuments(): void {
  db.exec(
    `insert into cash_voucher (id, code, kind, category, partner_id, account, amount, state, created_by, created_at, updated_at) values ` +
      `('pay-1', 'PC-2611-001', 'pay', 'operations', null, 'sacom', 50000, 'posted', 'employee-accountant', 1, 1), ` +
      `('receive-1', 'PT-2611-001', 'receive', 'customer_receipt', 'customer-1', 'cash', 50000, 'posted', 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into cash_voucher_line (id, cash_voucher_id, reference_type, reference_id, allocated_amount, created_at, updated_at) values ` +
      `('line-pay', 'pay-1', 'sales_order', 'order-1', 50000, 1, 1), ` +
      `('line-customer', 'receive-1', 'sales_order', 'order-1', 50000, 1, 1)`,
  );
  db.exec(
    `insert into cash_transfer (id, code, from_account, to_account, unit, amount, note, state, created_by, created_at, updated_at) values ` +
      `('transfer-1', 'TR-2611-001', 'cash', 'sacom', 'van_phat', 1000, null, 'posted', 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into blowing_film_sale (id, code, buyer, partner_id, material_id, quantity_micros, unit_price, subtotal, vat_amount, total, created_by, created_at, updated_at) values ` +
      `('sale-1', 'SALE-1', 'van_phat', null, 'material-1', 1000000, 1000, 1000, 80, 1080, 'employee-accountant', 1, 1)`,
  );
  db.exec(
    `insert into blowing_month_close (month, revenue, cost, result, vp_share, tn_share, closed_by, closed_at) values ` +
      `('2026-11', 1000, 0, 1000, 500, 500, 'employee-director', 1)`,
  );
}

function seedInventoryDocuments(): void {
  db.exec(
    `insert into stock_adjustment (id, code, material_id, product_id, warehouse, unit, book_quantity_micros, actual_quantity_micros, delta_micros, note, created_by, created_at) values ` +
      `('adjustment-1', 'KK-2611-001', 'material-1', null, 'blowing_machine', 'kg', 0, 1000000, 1000000, null, 'employee-accountant', 1)`,
  );
  db.exec(
    `insert into blowing_output (id, code, material_id, quantity_micros, unit, warehouse, note, created_by, created_at) values ` +
      `('output-1', 'SL-2611-001', 'material-1', 1000000, 'kg', 'blowing_machine', null, 'employee-accountant', 1)`,
  );
  db.exec(
    `insert into stock_min_stock (item_id, warehouse, min_stock) values ` +
      `('material-1', 'blowing_machine', 1000)`,
  );
  db.exec(
    `insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ` +
      `('ledger-1', 'production_in', 'material-1', null, 'blowing_machine', 'kg', 1000000, 'blowing_output', 'output-1', null, 'employee-accountant', 1)`,
  );
}

beforeEach(() => {
  ({ db, env } = freshDatabase("v3-seed-reset-"));
});

describe("the dev seed document reset", () => {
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

  it("clears cash documents and is idempotent", async () => {
    seedCashDocuments();

    await expect(resetCashDocuments(env)).resolves.toEqual({
      voucherLines: 2,
      vouchers: 2,
      transfers: 1,
      filmSales: 1,
      monthCloses: 1,
    });
    for (const table of ["cash_voucher_line", "cash_voucher", "cash_transfer", "blowing_film_sale", "blowing_month_close"]) {
      expect(count(table), table).toBe(0);
    }
    await expect(resetCashDocuments(env)).resolves.toEqual({
      voucherLines: 0,
      vouchers: 0,
      transfers: 0,
      filmSales: 0,
      monthCloses: 0,
    });
  });

  it("clears inventory and ledger documents while restoring append-only guards", async () => {
    seedInventoryDocuments();

    await expect(resetStockLedgerEntries(env)).resolves.toBe(1);
    await expect(resetInventoryDocuments(env)).resolves.toEqual({ adjustments: 1, outputs: 1, minStocks: 1 });
    for (const table of ["stock_ledger_entry", "stock_adjustment", "blowing_output", "stock_min_stock"]) {
      expect(count(table), table).toBe(0);
    }
    await expect(resetStockLedgerEntries(env)).resolves.toBe(0);
    await expect(resetInventoryDocuments(env)).resolves.toEqual({ adjustments: 0, outputs: 0, minStocks: 0 });

    expect(
      db.prepare("select name from sqlite_master where type = 'trigger' and name in ('stock_ledger_entry_no_delete', 'blowing_output_no_delete') order by name").all(),
    ).toEqual([{ name: "blowing_output_no_delete" }, { name: "stock_ledger_entry_no_delete" }]);
    db.exec(
      `insert into blowing_output (id, code, material_id, quantity_micros, unit, warehouse, note, created_by, created_at) values ` +
        `('output-2', 'SL-2611-002', 'material-1', 1000000, 'kg', 'blowing_machine', null, 'employee-accountant', 1)`,
    );
    db.exec(
      `insert into stock_ledger_entry (id, move, material_id, product_id, warehouse, unit, quantity_micros, reference_type, reference_id, reference_line_id, created_by, created_at) values ` +
        `('ledger-2', 'production_in', 'material-1', null, 'blowing_machine', 'kg', 1000000, 'blowing_output', 'output-2', null, 'employee-accountant', 1)`,
    );
    expect(() => db.exec("delete from blowing_output")).toThrow("blowing_output is append only");
    expect(() => db.exec("delete from stock_ledger_entry")).toThrow("stock_ledger_entry is append only");
  });
});
