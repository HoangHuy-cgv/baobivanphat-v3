// #tla-statechart-invariants
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Actor, Env } from "../../src/modules/platform/public.ts";
import { applyMigrations, envFor } from "../../src/testing/db.ts";

const holders = vi.hoisted(() => ({
  session: null as null | { actor: { userId: string; phone: string | null; name: string }; role: string; employeeId: string },
}));

vi.mock("../../src/modules/sales/service/session.ts", () => ({
  sessionFor: async () => holders.session,
  mayOpen: () => true,
  mayOpenQuotations: () => true,
  allowed: () => true,
  allowedOnQuotations: () => true,
  forbidden: () => new Response(JSON.stringify({ error: "forbidden" }), { status: 403 }),
  unauthorized: () => new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }),
  json: (body: unknown, status = 200) => new Response(JSON.stringify(body), { status }),
  readJson: async (request: Request) => {
    try {
      return await request.json();
    } catch {
      return null;
    }
  },
}));

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const tlaDir = path.join(repoRoot, "docs/tech/tla");

async function load<T>(relative: string): Promise<T> {
  const url = pathToFileURL(path.join(repoRoot, relative)).href;
  return (await import(url)) as T;
}

function source(relative: string): string {
  return readFileSync(path.join(repoRoot, relative), "utf8");
}

function statesOf(text: string, name: string): string[] {
  const match = new RegExp(`${name}\\s*=\\s*\\[([\\s\\S]*?)\\]`).exec(text);
  const body = match?.[1] ?? "";
  return [...body.matchAll(/"([^"]+)"/g)].flatMap((entry) => (entry[1] === undefined ? [] : [entry[1]]));
}

const actor: Actor = { userId: "user-director", phone: null, name: "Director" };

function request(body?: unknown): Request {
  return new Request("http://local/api/test", {
    method: "POST",
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

type Reply = {
  status: number;
  error?: string;
  quotation?: { id: string; state: string; convertedOrderId: string | null; lines: { id: string }[] };
  order?: { state: string };
  [key: string]: unknown;
};

async function reply(response: Response): Promise<Reply> {
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, ...body };
}

type QuotationModel = {
  QUOTATION_STATES: readonly string[];
  parseQuotationState: (value: unknown) => string;
  isQuotationExpired: (state: string, expiresAt: Date | null, now?: Date) => boolean;
  expiresAtFromPriced: (pricedAt: Date) => Date;
};

type OrderModel = {
  ORDER_STATES: readonly string[];
  gate1Refusal: (
    paymentMode: string,
    printType: string | null,
    goods: number,
    tool: number,
    paid: number,
  ) => string | null;
  gate2Refusal: (paymentMode: string, receivable: number) => string | null;
  isCompleted: (allFull: boolean, receivable: number) => boolean;
  canDeliver: (input: { paymentMode: string; paidMicros: number; totalMicros: number }) => {
    ok: boolean;
    code?: string;
  };
};

type QuotationService = {
  createQuotation: (env: Env, request: Request) => Promise<Response>;
  priceQuotation: (env: Env, request: Request, quotationId: string) => Promise<Response>;
  convertQuotation: (env: Env, request: Request, quotationId: string) => Promise<Response>;
};

type CancelService = {
  cancelDraft: (env: Env, request: Request, orderId: string) => Promise<Response>;
  cancelConfirmed: (env: Env, request: Request, orderId: string) => Promise<Response>;
};

type SupplyModel = {
  purchaseLineBasis: (state: string, line: { orderedMicros: number; netReceivedMicros: number }) => number;
  printOutstandingMicros: (line: { sentMicros: number; returnedMicros: number; damagedMicros: number }) => number;
  lineAmount: (micros: number, unitPrice: number) => number;
  ACTIVE_PURCHASE_STATES: readonly string[];
  ACTIVE_PRINT_JOB_STATES: readonly string[];
};

type PurchaseLine = { id: string };
type PurchaseRecord = { id: string; state: string; lines: PurchaseLine[] };

type SupplyService = {
  createPurchaseOrderRecord: (
    env: Env,
    actor: Actor,
    createdBy: string,
    input: {
      origin: string;
      salesOrderId: string | null;
      supplierId: string;
      unit: string;
      note: string | null;
      lines: PurchaseLineInput[];
    },
  ) => Promise<PurchaseRecord>;
  readPurchaseOrderRecord: (env: Env, id: string) => Promise<PurchaseRecord | null>;
  receiveGoods: (
    env: Env,
    actor: Actor,
    employeeId: string,
    record: PurchaseRecord,
    input: { lines: { purchaseOrderLineId: string; quantityMicros: number }[]; note: string | null; post: boolean },
  ) => Promise<unknown>;
  closePurchaseOrderRecord: (env: Env, actor: Actor, record: PurchaseRecord) => Promise<void>;
  cancelPurchaseOrderRecord: (
    env: Env,
    actor: Actor,
    record: PurchaseRecord,
    paidAmount: number,
    reason: string | null,
  ) => Promise<void>;
  createPrintJobRecord: (
    env: Env,
    actor: Actor,
    createdBy: string,
    input: {
      supplierId: string;
      note: string | null;
      send: boolean;
      lines: PrintLineInput[];
    },
  ) => Promise<PrintJobRecord>;
  sendPrintJobRecord: (env: Env, actor: Actor, record: PrintJobRecord) => Promise<void>;
  recordPrintReturns: (
    env: Env,
    actor: Actor,
    employeeId: string,
    record: PrintJobRecord,
    entries: { lineId: string; returnedMicros: number; damagedMicros: number; unitPrice?: number | null }[],
  ) => Promise<void>;
  cancelPrintJobRecord: (
    env: Env,
    actor: Actor,
    record: PrintJobRecord,
    reason: string | null,
    paidAmount?: number,
  ) => Promise<void>;
  readPrintJobRecord: (env: Env, id: string) => Promise<PrintJobRecord | null>;
};

type PurchaseLineInput = {
  id: string | null;
  kind: string;
  materialId: string | null;
  productId: string | null;
  salesOrderLineId: string | null;
  name: string;
  fullName: string | null;
  unit: string;
  quantityMicros: number;
  unitPrice: number;
};

type PrintLineInput = {
  salesOrderId: string;
  salesOrderLineId: string;
  productId: string;
  name: string;
  unit: string;
  sentMicros: number;
  unitPrice: number | null;
};

type PrintJobRecord = {
  id: string;
  state: string;
  lines: { id: string }[];
};

type CashModel = {
  VOUCHER_STATES: readonly string[];
  computeUnallocatedAmount: (amount: number, allocated: number, refunded: number) => number;
  assertAllocationsWithinAmount: (amount: number, lines: { allocatedAmount: number }[]) => number;
  initialVoucherState: (role: string, category: string) => string;
};

type BoardModel = {
  accountBoard: (
    rows: { state: string; account: string; kind: string; amount: number }[],
    transfers: { state: string; fromAccount: string; toAccount: string; amount: number }[],
  ) => { total: number; items: { balance: number }[] };
  ledgerActions: (
    row: { state: string; category: string; kind: string; partnerId: string | null; unallocatedAmount: number; id: string },
    role: string,
    orders: readonly unknown[],
  ) => { type: string }[];
};

type VoucherRow = {
  id: string;
  kind: string;
  amount: number;
  state: string;
};

type CashService = {
  createVoucherRecord: (
    env: Env,
    actor: Actor,
    input: {
      kind: string;
      category: string;
      partnerId: string | null;
      employeeId: string | null;
      account: string;
      unit: string;
      amount: number;
      state: string;
      note: string | null;
      createdBy: string;
      postedBy: string | null;
      postedAt: Date | null;
      settlementMonth: string | null;
      allocations?: { referenceType: string; referenceId: string; allocatedAmount: number }[];
    },
    now?: Date,
  ) => Promise<VoucherRow>;
};

type VoucherView = {
  amount: number;
  allocatedAmount: number;
  unallocatedAmount: number;
};

type MoneyService = {
  buildVoucherView: (env: Env, row: VoucherRow) => Promise<VoucherView>;
  assertSupplierTargetsValid: (
    env: Env,
    partnerId: string,
    lines: { referenceType: string; referenceId: string; allocatedAmount: number }[],
    excludeVoucherId: string | null,
  ) => Promise<void>;
  payablesByPartner: (env: Env) => Promise<{ total: number; partners: { payable: number }[] }>;
  groupReceivables: (orders: unknown[], partners: unknown[]) => {
    total: number;
    partners: { receivable: number; orders: { receivable: number; paid: number }[] }[];
  };
};

const quotationStates = ["pending_price", "priced", "converted", "rejected", "expired", "cancel"];
const orderStates = ["draft", "sale", "cancel"];
const purchaseStates = ["ordered", "partial_receipt", "received", "cancel"];
const printStates = ["job_draft", "sent", "partial", "closed", "cancel"];
const voucherStates = ["draft", "posted", "cancel"];

let db: DatabaseSync;
let env: Env;

function seedBase(): void {
  db.exec(
    `insert into partner (id, code, name, name_key, is_customer, customer_payment_mode, salesperson_id, is_supplier, supplier_kind, supplier_payment_mode, status, created_at, updated_at) values ` +
      `('customer-1', 'DT-00001', 'Customer One', 'customer one', 1, 'postpaid', null, 0, null, null, 'active', 1, 1), ` +
      `('supplier-1', 'NCC-00001', 'Supplier One', 'supplier one', 0, null, null, 1, 'material', 'postpaid', 'active', 1, 1)`,
  );
  db.exec(
    `insert into product (id, code, name, name_key, product_group, print_type, pouch_style, seal_type, closure, features, handle_type, cut_pitch_mm, web_width_mm, finished_width_mm, length_mm, width_mm, thickness_mic, bottom_gusset_mm, size_class, colour, selling_price, status, created_at, updated_at) values ` +
      `('product-quote', 'SP-00001', 'Pouch Quote', 'pouch quote', 'single_film_pouch', 'silk_screen', 'stand_up_pouch', 'back_center', 'spout', '[]', 'none', 200, 700, 350, 240, 160, 60, 40, null, null, null, 'active', 1, 1)`,
  );
}

function seedOrder(id: string, code: string, state: string): void {
  db.exec(
    `insert into sales_order (id, code, customer_id, payment_mode, state, created_at, updated_at) values ` +
      `('${id}', '${code}', 'customer-1', 'postpaid', '${state}', 1, 1);` +
      `insert into sales_order_line (id, order_id, product_id, product_name, product_group, print_type, quantity, quantity_micros, unit_price, spec_json, created_at, updated_at) values ` +
      `('line-${id}', '${id}', 'product-quote', 'Pouch Quote', 'tui_ngcs', 'silk_screen', 5000, 5000000, 9000, '{}', 1, 1)`,
  );
}

beforeEach(() => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-tla-"));
  db = new DatabaseSync(path.join(directory, "tla.sqlite"));
  applyMigrations(db);
  db.exec("pragma foreign_keys = on");
  env = envFor(db);
  holders.session = { actor: actor, role: "director", employeeId: "employee-director" };
  seedBase();
});

describe("TLA+ artifacts and state drift", () => {
  it("keeps the three spec and config pairs on disk with safety and liveness operators", () => {
    for (const name of ["QuotationToOrder", "OrderAndFulfillment", "CashAndAllocation"]) {
      const tla = readFileSync(path.join(tlaDir, `${name}.tla`), "utf8");
      const cfg = readFileSync(path.join(tlaDir, `${name}.cfg`), "utf8");
      expect(tla).toContain("---- MODULE");
      expect(tla).toContain("~>");
      expect(cfg).toContain("SPECIFICATION Spec");
      expect(cfg).toContain("INVARIANT");
    }
  });

  it("names every invariant and liveness property in its config", () => {
    const expected: Record<string, string[]> = {
      QuotationToOrder: [
        "QuotationNotConvertible",
        "UniqueConvertedOrder",
        "ConvertedQuotationImmutable",
        "QuotationTermination",
      ],
      OrderAndFulfillment: [
        "Gate1PrepaidInvariant",
        "CompletionGate2",
        "CloseShortOnlyFromPartialReceipt",
        "NoCancelWithLiveChildrenOrPostedMoney",
        "OrderTermination",
        "PurchaseTermination",
        "PrintTermination",
      ],
      CashAndAllocation: [
        "ReceiptConservation",
        "NoEffectiveAllocationToCancelled",
        "NonNegativeReceivableAndPayable",
        "VoucherProgress",
      ],
    };
    for (const [name, operators] of Object.entries(expected)) {
      const tla = readFileSync(path.join(tlaDir, `${name}.tla`), "utf8");
      const cfg = readFileSync(path.join(tlaDir, `${name}.cfg`), "utf8");
      for (const operator of operators) {
        expect(tla).toContain(`${operator} ==`);
        expect(cfg).toContain(operator);
      }
    }
  });

  it("keeps every cancel path guarded by posted money and live children", () => {
    const orderTla = readFileSync(path.join(tlaDir, "OrderAndFulfillment.tla"), "utf8");
    const cashTla = readFileSync(path.join(tlaDir, "CashAndAllocation.tla"), "utf8");
    expect(orderTla).toContain("NoCancelWithLiveChildrenOrPostedMoney ==");
    expect(orderTla).toContain("poPaid[p] = 0");
    expect(orderTla).toContain("liveChildren[o] = 0");
    expect(cashTla).toContain("NoEffectiveAllocationToCancelled ==");
    expect(cashTla).toContain("orderState[allocTarget[v]] /= \"cancel\"");

    const salesCancel = source("src/modules/sales/service/cancel.ts");
    expect(salesCancel).toContain("orderPaid > 0");
    expect(salesCancel).toContain("amount_below_paid");
    expect(salesCancel).toContain("unlinkDraftOrderAllocations");
    for (const guard of [
      source("src/modules/supply/service/print-jobs.ts"),
      source("src/modules/supply/service/purchase-orders.ts"),
    ]) {
      expect(guard).toContain("paidAmount > 0");
      expect(guard).toContain("po_has_payments");
    }
  });

  it("matches the exported and local state constants against the specs and the diagrams", () => {
    const statecharts = source("docs/tech/statecharts.md");
    expect([...statecharts.matchAll(/stateDiagram-v2/g)].length).toBe(3);

    const quotationSource = source("src/modules/sales/model/quotation.ts");
    const orderSource = source("src/modules/sales/model/order.ts");
    const supplySource = source("src/modules/supply/model/supply.ts");
    const voucherSource = source("src/modules/cash/model/voucher.ts");

    expect(statesOf(quotationSource, "QUOTATION_STATES")).toEqual(quotationStates);
    expect(statesOf(orderSource, "ORDER_STATES")).toEqual(orderStates);
    expect(statesOf(supplySource, "PURCHASE_ORDER_STATES")).toEqual(purchaseStates);
    expect(statesOf(supplySource, "PRINT_JOB_STATES")).toEqual(printStates);
    expect(statesOf(voucherSource, "VOUCHER_STATES")).toEqual(voucherStates);

    const quotationTla = readFileSync(path.join(tlaDir, "QuotationToOrder.tla"), "utf8");
    const orderTla = readFileSync(path.join(tlaDir, "OrderAndFulfillment.tla"), "utf8");
    const cashTla = readFileSync(path.join(tlaDir, "CashAndAllocation.tla"), "utf8");

    for (const state of quotationStates) {
      expect(quotationTla).toContain(`"${state}"`);
      expect(statecharts).toContain(state);
    }
    for (const state of orderStates) {
      expect(orderTla).toContain(`"${state}"`);
      expect(statecharts).toContain(state);
    }
    for (const state of [...purchaseStates, ...printStates]) {
      expect(orderTla).toContain(`"${state}"`);
      expect(statecharts).toContain(state);
    }
    for (const state of voucherStates) {
      expect(cashTla).toContain(`"${state}"`);
      expect(statecharts).toContain(state);
    }
  });

  it("keeps the exported state arrays equal to the values the services parse", async () => {
    const quotationModel = await load<QuotationModel>("src/modules/sales/model/quotation.ts");
    const orderModel = await load<OrderModel>("src/modules/sales/model/order.ts");
    const cashModel = await load<CashModel>("src/modules/cash/model/voucher.ts");
    expect([...quotationModel.QUOTATION_STATES]).toEqual(quotationStates);
    expect([...orderModel.ORDER_STATES]).toEqual(orderStates);
    expect([...cashModel.VOUCHER_STATES]).toEqual(voucherStates);
    for (const state of quotationStates) expect(quotationModel.parseQuotationState(state)).toBe(state);
    expect(() => quotationModel.parseQuotationState("draft")).toThrow();
  });
});

describe("quotation to order model and service", () => {
  it("expires only a priced quotation after its fifteen day window", async () => {
    const model = await load<QuotationModel>("src/modules/sales/model/quotation.ts");
    const pricedAt = new Date("2026-11-01T03:00:00.000Z");
    const expiresAt = model.expiresAtFromPriced(pricedAt);
    expect(model.isQuotationExpired("priced", expiresAt, new Date(expiresAt.getTime() + 1))).toBe(true);
    expect(model.isQuotationExpired("priced", expiresAt, new Date(expiresAt.getTime() - 1))).toBe(false);
    expect(model.isQuotationExpired("pending_price", expiresAt, new Date("2027-01-01"))).toBe(false);
    expect(model.isQuotationExpired("priced", null, new Date("2027-01-01"))).toBe(false);
  });

  it("refuses conversion before pricing and refuses a second conversion of one quotation", async () => {
    const service = await load<QuotationService>("src/modules/sales/service/quotations.ts");
    const created = await reply(
      await service.createQuotation(
        env,
        request({
          customerId: "customer-1",
          brand: "Brand One",
          productGroup: "single_film_pouch",
          printType: "silk_screen",
          designFileKey: "design/one.png",
          lines: [{ productId: "product-quote", quantity: 5000 }],
        }),
      ),
    );
    expect(created.status).toBe(201);
    const quotation = created.quotation;
    if (quotation === undefined) throw new Error("missing quotation");

    const early = await reply(await service.convertQuotation(env, request({}), quotation.id));
    expect(early.status).toBe(400);
    expect(early.error).toBe("quotation_not_convertible");

    const priced = await reply(
      await service.priceQuotation(env, request({ unitPrice: 9000, moq: 3000 }), quotation.id),
    );
    expect(priced.status).toBe(200);
    expect(priced.quotation?.state).toBe("priced");

    const converted = await reply(await service.convertQuotation(env, request({}), quotation.id));
    expect(converted.status).toBe(201);
    expect(converted.quotation?.state).toBe("converted");
    expect(converted.quotation?.convertedOrderId).not.toBeNull();

    const again = await reply(await service.convertQuotation(env, request({}), quotation.id));
    expect(again.status).toBe(400);
    expect(again.error).toBe("quotation_not_convertible");

    const row = db.prepare("select count(*) as total from sales_order where quotation_id = ?").get(quotation.id) as {
      total: number;
    };
    expect(Number(row.total)).toBe(1);
  });

  it("refuses conversion when a line lost its price or the requested quantity is below MOQ", async () => {
    const service = await load<QuotationService>("src/modules/sales/service/quotations.ts");
    const created = await reply(
      await service.createQuotation(
        env,
        request({
          customerId: "customer-1",
          brand: "Brand One",
          productGroup: "single_film_pouch",
          printType: "silk_screen",
          designFileKey: "design/one.png",
          lines: [{ productId: "product-quote", quantity: 5000 }],
        }),
      ),
    );
    const quotation = created.quotation;
    if (quotation === undefined) throw new Error("missing quotation");
    await service.priceQuotation(env, request({ unitPrice: 9000, moq: 3000 }), quotation.id);
    const lineId = quotation.lines[0]?.id;
    if (lineId === undefined) throw new Error("missing line");

    const below = await reply(
      await service.convertQuotation(env, request({ quantities: { [lineId]: 2999 } }), quotation.id),
    );
    expect(below.status).toBe(400);
    expect(below.error).toBe("below_moq");

    db.prepare("update quotation_line set unit_price = null where id = ?").run(lineId);
    const unpriced = await reply(await service.convertQuotation(env, request({}), quotation.id));
    expect(unpriced.status).toBe(400);
    expect(unpriced.error).toBe("quotation_not_convertible");
  });
});

describe("order and fulfillment model and service", () => {
  it("enforces Gate 1 for prepaid, Gate 2 for completion, and credit delivery", async () => {
    const model = await load<OrderModel>("src/modules/sales/model/order.ts");
    expect(model.gate1Refusal("prepaid", "silk_screen", 1_000_000, 0, 0)).toBe("gate1_prepaid_unpaid");
    expect(model.gate1Refusal("prepaid", "silk_screen", 1_000_000, 0, 539_999)).toBe("gate1_prepaid_unpaid");
    expect(model.gate1Refusal("prepaid", "silk_screen", 1_000_000, 0, 540_000)).toBeNull();
    expect(model.gate1Refusal("prepaid", "rotogravure", 1_000_000, 2_000_000, 1_000_000)).toBe(
      "print_tool_unpaid",
    );
    expect(model.gate1Refusal("postpaid", "silk_screen", 1_000_000, 0, 0)).toBeNull();
    expect(model.gate1Refusal("credit", "silk_screen", 1_000_000, 0, 0)).toBeNull();
    expect(model.gate2Refusal("prepaid", 1)).toBe("gate2_receivable_unpaid");
    expect(model.gate2Refusal("prepaid", 0)).toBeNull();
    expect(model.gate2Refusal("credit", 1)).toBeNull();
    expect(model.isCompleted(true, 0)).toBe(true);
    expect(model.isCompleted(true, 1)).toBe(false);
    expect(model.isCompleted(false, 0)).toBe(false);
    expect(model.canDeliver({ paymentMode: "credit", paidMicros: 0, totalMicros: 10 }).ok).toBe(true);
    expect(model.canDeliver({ paymentMode: "prepaid", paidMicros: 9, totalMicros: 10 })).toEqual({
      ok: false,
      code: "delivery_unpaid",
    });
  });

  it("refuses to cancel a confirmed order with a live supply child and cancels once it is closed", async () => {
    seedOrder("order-live", "DH-00001", "sale");
    db.exec(
      `insert into purchase_order (id, code, origin, sales_order_id, supplier_id, unit, vat_rate, invoiced, created_by, created_at, updated_at) values ` +
        `('po-live', 'PO-00001', 'order', 'order-live', 'supplier-1', 'van_phat', 8, 0, 'accountant', 1, 1)`,
    );
    const cancel = await load<CancelService>("src/modules/sales/service/cancel.ts");
    const blocked = await reply(await cancel.cancelConfirmed(env, request(), "order-live"));
    expect(blocked.status).toBe(409);
    expect(blocked.error).toBe("live_children");

    db.prepare("update purchase_order set cancelled_at = 1 where id = 'po-live'").run();
    const cleared = await reply(await cancel.cancelConfirmed(env, request(), "order-live"));
    expect(cleared.status).toBe(200);
    expect(cleared.order?.state).toBe("cancel");
  });

  it("refuses to cancel a draft order that holds a posted receipt and cancels it after unlink", async () => {
    seedOrder("order-paid", "DH-00002", "draft");
    db.exec(
      `insert into cash_voucher (id, code, kind, category, partner_id, account, unit, amount, state, created_by, posted_by, posted_at, created_at, updated_at) values ` +
        `('receipt-1', 'PT-00001', 'receive', 'customer_receipt', 'customer-1', 'cash', 'van_phat', 1000, 'posted', 'director', 'director', 1, 1, 1);` +
        `insert into cash_voucher_line (id, cash_voucher_id, reference_type, reference_id, allocated_amount, created_at, updated_at) values ` +
        `('receipt-line-1', 'receipt-1', 'sales_order', 'order-paid', 1000, 1, 1)`,
    );
    const cancel = await load<CancelService>("src/modules/sales/service/cancel.ts");
    const blocked = await reply(await cancel.cancelDraft(env, request(), "order-paid"));
    expect(blocked.status).toBe(400);
    expect(blocked.error).toBe("amount_below_paid");

    db.exec(
      `delete from cash_voucher_line where id = 'receipt-line-1';` +
        `delete from cash_voucher where id = 'receipt-1'`,
    );
    const cleared = await reply(await cancel.cancelDraft(env, request(), "order-paid"));
    expect(cleared.status).toBe(200);
    expect(cleared.order?.state).toBe("cancel");
  });

  it("refuses to cancel a confirmed order that holds posted money and unlinks draft allocations", async () => {
    seedOrder("order-sale-paid", "DH-00003", "sale");
    db.exec(
      `insert into cash_voucher (id, code, kind, category, partner_id, account, unit, amount, state, created_by, posted_by, posted_at, created_at, updated_at) values ` +
        `('receipt-sale-1', 'PT-00003', 'receive', 'customer_receipt', 'customer-1', 'cash', 'van_phat', 1000, 'posted', 'director', 'director', 1, 1, 1);` +
        `insert into cash_voucher_line (id, cash_voucher_id, reference_type, reference_id, allocated_amount, created_at, updated_at) values ` +
        `('receipt-sale-line-1', 'receipt-sale-1', 'sales_order', 'order-sale-paid', 1000, 1, 1)`,
    );
    const cancel = await load<CancelService>("src/modules/sales/service/cancel.ts");
    const blocked = await reply(await cancel.cancelConfirmed(env, request(), "order-sale-paid"));
    expect(blocked.status).toBe(400);
    expect(blocked.error).toBe("amount_below_paid");
    const stillSale = db.prepare("select state from sales_order where id = 'order-sale-paid'").get();
    expect(stillSale).toEqual({ state: "sale" });

    seedOrder("order-sale-draft-alloc", "DH-00004", "sale");
    db.exec(
      `insert into cash_voucher (id, code, kind, category, partner_id, account, unit, amount, state, created_by, posted_by, posted_at, created_at, updated_at) values ` +
        `('receipt-sale-2', 'PT-00004', 'receive', 'customer_receipt', 'customer-1', 'cash', 'van_phat', 1000, 'draft', 'director', null, null, 1, 1);` +
        `insert into cash_voucher_line (id, cash_voucher_id, reference_type, reference_id, allocated_amount, created_at, updated_at) values ` +
        `('receipt-sale-line-2', 'receipt-sale-2', 'sales_order', 'order-sale-draft-alloc', 1000, 1, 1)`,
    );
    const cleared = await reply(await cancel.cancelConfirmed(env, request(), "order-sale-draft-alloc"));
    expect(cleared.status).toBe(200);
    expect(cleared.order?.state).toBe("cancel");
    const left = db.prepare("select count(*) as n from cash_voucher_line where reference_id = 'order-sale-draft-alloc'").get();
    expect(left).toEqual({ n: 0 });
  });

  it("treats close-short as valid only from partial receipt and refuses it from ordered", async () => {
    const supply = await load<SupplyService>("src/modules/supply/service/purchase-orders.ts");
    const ordered = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(10_000_000)],
    });
    await expect(supply.closePurchaseOrderRecord(env, actor, ordered)).rejects.toMatchObject({
      code: "invalid_purchase_order_state",
    });

    const partial = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(10_000_000)],
    });
    const line = partial.lines[0];
    if (line === undefined) throw new Error("missing purchase line");
    await supply.receiveGoods(env, actor, "warehouse", partial, {
      lines: [{ purchaseOrderLineId: line.id, quantityMicros: 4_000_000 }],
      note: null,
      post: true,
    });
    const afterReceipt = await supply.readPurchaseOrderRecord(env, partial.id);
    if (afterReceipt === null) throw new Error("missing purchase order");
    expect(afterReceipt.state).toBe("partial_receipt");
    await supply.closePurchaseOrderRecord(env, actor, afterReceipt);
    const closed = await supply.readPurchaseOrderRecord(env, partial.id);
    expect(closed?.state).toBe("received");
  });

  it("refuses to cancel a purchase order with receipts or payments and cancels a clean one", async () => {
    const supply = await load<SupplyService>("src/modules/supply/service/purchase-orders.ts");
    const received = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(10_000_000)],
    });
    const line = received.lines[0];
    if (line === undefined) throw new Error("missing purchase line");
    await supply.receiveGoods(env, actor, "warehouse", received, {
      lines: [{ purchaseOrderLineId: line.id, quantityMicros: 2_000_000 }],
      note: null,
      post: true,
    });
    const withReceipt = await supply.readPurchaseOrderRecord(env, received.id);
    if (withReceipt === null) throw new Error("missing purchase order");
    await expect(supply.cancelPurchaseOrderRecord(env, actor, withReceipt, 0, null)).rejects.toMatchObject({
      code: "po_has_posted_receipts",
    });

    const paid = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(10_000_000)],
    });
    await expect(supply.cancelPurchaseOrderRecord(env, actor, paid, 100, null)).rejects.toMatchObject({
      code: "po_has_payments",
    });

    const clean = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(10_000_000)],
    });
    await supply.cancelPurchaseOrderRecord(env, actor, clean, 0, null);
    const cancelled = await supply.readPurchaseOrderRecord(env, clean.id);
    expect(cancelled?.state).toBe("cancel");
  });

  it("walks a print job from draft to closed and blocks cancel after a return", async () => {
    const jobs = await load<SupplyService>("src/modules/supply/service/print-jobs.ts");
    const job = await jobs.createPrintJobRecord(env, actor, "accountant", {
      supplierId: "supplier-1",
      note: null,
      send: true,
      lines: [printLine(5_000_000)],
    });
    expect(job.state).toBe("sent");
    const line = job.lines[0];
    if (line === undefined) throw new Error("missing print line");
    await expect(
      jobs.recordPrintReturns(env, actor, "warehouse", job, [
        { lineId: line.id, returnedMicros: 6_000_000, damagedMicros: 0, unitPrice: 2000 },
      ]),
    ).rejects.toMatchObject({ code: "invalid_return_qty" });

    await jobs.recordPrintReturns(env, actor, "warehouse", job, [
      { lineId: line.id, returnedMicros: 5_000_000, damagedMicros: 0, unitPrice: 2000 },
    ]);
    const closed = await jobs.readPrintJobRecord(env, job.id);
    expect(closed?.state).toBe("closed");

    const partial = await jobs.createPrintJobRecord(env, actor, "accountant", {
      supplierId: "supplier-1",
      note: null,
      send: true,
      lines: [printLine(10_000_000)],
    });
    const partialLine = partial.lines[0];
    if (partialLine === undefined) throw new Error("missing print line");
    await jobs.recordPrintReturns(env, actor, "warehouse", partial, [
      { lineId: partialLine.id, returnedMicros: 4_000_000, damagedMicros: 0, unitPrice: 2000 },
    ]);
    const partly = await jobs.readPrintJobRecord(env, partial.id);
    expect(partly?.state).toBe("partial");
    if (partly === null) throw new Error("missing print job");
    await expect(jobs.cancelPrintJobRecord(env, actor, partly, null)).rejects.toMatchObject({
      code: "print_job_has_returns",
    });

    const fresh = await jobs.createPrintJobRecord(env, actor, "accountant", {
      supplierId: "supplier-1",
      note: null,
      send: false,
      lines: [printLine(5_000_000)],
    });
    await jobs.sendPrintJobRecord(env, actor, fresh);
    await expect(jobs.cancelPrintJobRecord(env, actor, fresh, null, 100)).rejects.toMatchObject({
      code: "po_has_payments",
    });
    await jobs.cancelPrintJobRecord(env, actor, fresh, null);
    const cancelled = await jobs.readPrintJobRecord(env, fresh.id);
    expect(cancelled?.state).toBe("cancel");
  });

  it("keeps purchase and print state math aligned with the model", async () => {
    const model = await load<SupplyModel>("src/modules/supply/model/supply.ts");
    expect(model.purchaseLineBasis("cancel", { orderedMicros: 10, netReceivedMicros: 4 })).toBe(0);
    expect(model.purchaseLineBasis("received", { orderedMicros: 10, netReceivedMicros: 4 })).toBe(4);
    expect(model.purchaseLineBasis("partial_receipt", { orderedMicros: 10, netReceivedMicros: 4 })).toBe(10);
    expect(model.printOutstandingMicros({ sentMicros: 10, returnedMicros: 3, damagedMicros: 2 })).toBe(5);
    expect(model.lineAmount(2_000_000, 1500)).toBe(3000);
    expect([...model.ACTIVE_PURCHASE_STATES]).toEqual(["ordered", "partial_receipt"]);
    expect([...model.ACTIVE_PRINT_JOB_STATES]).toEqual(["job_draft", "sent", "partial"]);
  });
});

function purchaseLine(quantityMicros: number): PurchaseLineInput {
  return {
    id: null,
    kind: "pouch",
    materialId: null,
    productId: "product-quote",
    salesOrderLineId: null,
    name: "Pouch Quote",
    fullName: null,
    unit: "piece",
    quantityMicros: quantityMicros,
    unitPrice: 1000,
  };
}

function printLine(sentMicros: number): PrintLineInput {
  return {
    salesOrderId: "order-print",
    salesOrderLineId: "line-print",
    productId: "product-quote",
    name: "Pouch Quote",
    unit: "piece",
    sentMicros: sentMicros,
    unitPrice: 2000,
  };
}

describe("cash conservation and allocation", () => {
  it("computes unallocated credit from amount, allocation, and posted refunds", async () => {
    const model = await load<CashModel>("src/modules/cash/model/voucher.ts");
    expect(model.computeUnallocatedAmount(10_000, 4_000, 1_000)).toBe(5_000);
    expect(model.computeUnallocatedAmount(10_000, 10_000, 0)).toBe(0);
    expect(model.computeUnallocatedAmount(10_000, 0, 0)).toBe(10_000);
    expect(model.assertAllocationsWithinAmount(10_000, [{ allocatedAmount: 4_000 }])).toBe(4_000);
    expect(() => model.assertAllocationsWithinAmount(10_000, [{ allocatedAmount: 11_000 }])).toThrow();
    expect(model.initialVoucherState("director", "customer_receipt")).toBe("posted");
    expect(model.initialVoucherState("accountant", "customer_refund")).toBe("draft");
    expect(model.initialVoucherState("sales", "customer_receipt")).toBe("draft");
  });

  it("keeps a posted receipt equal to allocated plus unallocated plus refunded", async () => {
    const cash = await load<CashService>("src/modules/cash/service/vouchers.ts");
    const money = await load<MoneyService>("src/modules/money/service/vouchers.ts");
    const receipt = await cash.createVoucherRecord(env, actor, {
      kind: "receive",
      category: "customer_receipt",
      partnerId: "customer-1",
      employeeId: null,
      account: "cash",
      unit: "van_phat",
      amount: 10_000,
      state: "posted",
      note: null,
      createdBy: "employee-director",
      postedBy: "employee-director",
      postedAt: new Date(),
      settlementMonth: null,
      allocations: [{ referenceType: "sales_order", referenceId: "order-x", allocatedAmount: 4_000 }],
    });
    const before = await money.buildVoucherView(env, receipt);
    expect(before.allocatedAmount).toBe(4_000);
    expect(before.unallocatedAmount).toBe(6_000);
    expect(before.allocatedAmount + before.unallocatedAmount).toBe(before.amount);

    await cash.createVoucherRecord(env, actor, {
      kind: "pay",
      category: "customer_refund",
      partnerId: "customer-1",
      employeeId: null,
      account: "cash",
      unit: "van_phat",
      amount: 1_000,
      state: "posted",
      note: null,
      createdBy: "employee-director",
      postedBy: "employee-director",
      postedAt: new Date(),
      settlementMonth: null,
      allocations: [{ referenceType: "cash_voucher", referenceId: receipt.id, allocatedAmount: 1_000 }],
    });
    const after = await money.buildVoucherView(env, receipt);
    expect(after.unallocatedAmount).toBe(5_000);
    expect(after.allocatedAmount + after.unallocatedAmount + 1_000).toBe(after.amount);
  });

  it("refuses an allocation above the supplier payable or to a cancelled purchase order", async () => {
    const supply = await load<SupplyService>("src/modules/supply/service/purchase-orders.ts");
    const cash = await load<CashService>("src/modules/cash/service/vouchers.ts");
    const money = await load<MoneyService>("src/modules/money/service/payables.ts");
    const po = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(10_000_000)],
    });
    await cash.createVoucherRecord(env, actor, {
      kind: "pay",
      category: "supplier_payment",
      partnerId: "supplier-1",
      employeeId: null,
      account: "cash",
      unit: "van_phat",
      amount: 5_000,
      state: "posted",
      note: null,
      createdBy: "employee-director",
      postedBy: "employee-director",
      postedAt: new Date(),
      settlementMonth: null,
      allocations: [{ referenceType: "purchase_order", referenceId: po.id, allocatedAmount: 5_000 }],
    });
    await expect(
      money.assertSupplierTargetsValid(
        env,
        "supplier-1",
        [{ referenceType: "purchase_order", referenceId: po.id, allocatedAmount: 6_000 }],
        null,
      ),
    ).rejects.toMatchObject({ code: "allocation_exceeds_payable" });

    const doomed = await supply.createPurchaseOrderRecord(env, actor, "accountant", {
      origin: "stock",
      salesOrderId: null,
      supplierId: "supplier-1",
      unit: "van_phat",
      note: null,
      lines: [purchaseLine(1_000_000)],
    });
    await supply.cancelPurchaseOrderRecord(env, actor, doomed, 0, null);
    await expect(
      money.assertSupplierTargetsValid(
        env,
        "supplier-1",
        [{ referenceType: "purchase_order", referenceId: doomed.id, allocatedAmount: 1 }],
        null,
      ),
    ).rejects.toMatchObject({ code: "invalid_allocation" });

    const board = await money.payablesByPartner(env);
    expect(board.total).toBeGreaterThanOrEqual(0);
    for (const partner of board.partners) expect(partner.payable).toBeGreaterThanOrEqual(0);
  });

  it("excludes draft and settled orders from receivables and never returns a negative balance", async () => {
    const money = await load<MoneyService>("src/modules/money/service/receivables.ts");
    const orders = [
      {
        id: "o-sale",
        code: "DH-1",
        createdAt: "2026-11-01T00:00:00.000Z",
        state: "sale",
        customer: { id: "customer-1", code: "DT-1", name: "Customer One" },
        amountToCollect: 10_000,
        orderReceivable: 4_000,
        full: false,
        invoiced: false,
        brand: "Brand One",
        needsBrand: true,
        lines: [],
        paymentMode: "postpaid",
      },
      {
        id: "o-draft",
        code: "DH-2",
        createdAt: "2026-11-02T00:00:00.000Z",
        state: "draft",
        customer: { id: "customer-1", code: "DT-1", name: "Customer One" },
        amountToCollect: 10_000,
        orderReceivable: 10_000,
        full: false,
        invoiced: false,
        brand: "Brand One",
        needsBrand: true,
        lines: [],
        paymentMode: "postpaid",
      },
      {
        id: "o-zero",
        code: "DH-3",
        createdAt: "2026-11-03T00:00:00.000Z",
        state: "sale",
        customer: { id: "customer-1", code: "DT-1", name: "Customer One" },
        amountToCollect: 5_000,
        orderReceivable: 0,
        full: true,
        invoiced: false,
        brand: "Brand One",
        needsBrand: true,
        lines: [],
        paymentMode: "postpaid",
      },
    ];
    const partners = [{ id: "customer-1", code: "DT-1", name: "Customer One", isCustomer: true, isSupplier: false, paymentMode: "postpaid" }];
    const board = money.groupReceivables(orders, partners);
    expect(board.total).toBe(4_000);
    expect(board.partners.length).toBe(1);
    const partner = board.partners[0];
    if (partner === undefined) throw new Error("missing partner");
    expect(partner.orders.length).toBe(1);
    for (const order of partner.orders) {
      expect(order.receivable).toBeGreaterThanOrEqual(0);
      expect(order.paid).toBeGreaterThanOrEqual(0);
    }
  });

  it("bases the ledger on posted rows and offers cancel for every live voucher", async () => {
    const boardModel = await load<BoardModel>("src/modules/cash/model/board.ts");
    const board = boardModel.accountBoard(
      [
        { state: "posted", account: "cash", kind: "receive", amount: 10_000 },
        { state: "draft", account: "cash", kind: "receive", amount: 50_000 },
        { state: "posted", account: "cash", kind: "pay", amount: 4_000 },
      ],
      [],
    );
    expect(board.total).toBe(6_000);
    const draftActions = boardModel.ledgerActions(
      { state: "draft", category: "customer_receipt", kind: "receive", partnerId: "customer-1", unallocatedAmount: 0, id: "v1" },
      "accountant",
      [],
    );
    expect(draftActions.map((entry) => entry.type)).toContain("post");
    expect(draftActions.map((entry) => entry.type)).toContain("cancel");
    const cancelledActions = boardModel.ledgerActions(
      { state: "cancel", category: "customer_receipt", kind: "receive", partnerId: "customer-1", unallocatedAmount: 0, id: "v2" },
      "director",
      [],
    );
    expect(cancelledActions).toEqual([]);
  });
});
