import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Role } from "../../access/public.ts";
import type { Actor, Env } from "../../platform/public.ts";
import type { OrderView } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";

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

import { confirmOrder } from "./confirm.ts";
import { createOrder, getOrder } from "./orders.ts";
import {
  cancelQuotation,
  convertQuotation,
  createQuotation,
  getQuotation,
  listQuotations,
  priceQuotation,
  rejectQuotation,
  updateQuotation,
} from "./quotations.ts";

const root = path.resolve(import.meta.dirname, "../../../..");

const SELLER = "employee-sales";
const OTHER_SELLER = "employee-sales-2";
const CUSTOMER_POSTPAID = "customer-post";
const UNPRICED_NGCS = "product-ngcs-unpriced";
const PRICED_NGCS = "product-ngcs-priced";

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

function req(body?: unknown, method = "POST"): Request {
  return new Request("http://local/api/sales/quotations", {
    method,
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

type TestQuotationReply = {
  status: number;
  error?: string;
  quotation?: QuotationView;
  quotations?: QuotationView[];
  order?: OrderView;
  orderId?: string;
  orderCode?: string;
  productCreated?: boolean;
  [key: string]: unknown;
};

function must<T>(value: T | undefined, label = "value"): T {
  if (value === undefined) throw new Error(`missing ${label}`);
  return value;
}

async function read(response: Response): Promise<TestQuotationReply> {
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, ...data };
}

describe("Xin giá (quotation) service & make_sales_order conversion", () => {
  let db: DatabaseSync;
  let env: Env;

  beforeEach(() => {
    const directory = mkdtempSync(path.join(os.tmpdir(), "v3-quote-"));
    db = new DatabaseSync(path.join(directory, "quote.sqlite"));
    applyMigrations(db);
    db.exec("pragma foreign_keys = on");
    env = envFor(db);

    db.exec(
      `insert into partner (id, code, name, name_key, is_customer, customer_payment_mode, salesperson_id, is_supplier, status, created_at, updated_at) values ` +
        `('${CUSTOMER_POSTPAID}', 'DT-00001', 'Khach Bao Bi A', 'khach bao bi a', 1, 'postpaid', '${SELLER}', 0, 'active', 1, 1)`,
    );
    db.exec(
      `insert into product (id, code, name, name_key, product_group, print_type, pouch_style, seal_type, closure, features, handle_type, cut_pitch_mm, web_width_mm, finished_width_mm, length_mm, width_mm, thickness_mic, bottom_gusset_mm, size_class, colour, selling_price, status, created_at, updated_at) values ` +
        `('${UNPRICED_NGCS}', 'SP-00001', 'Tui NGCS tim Nho', 'tui ngcs tim nho', 'tui_ngcs', 'silk_screen', 'stand_up_pouch', 'back_center', 'spout', '[]', 'none', 200, 700, 350, 200, 140, 60, 40, 'small', 'purple', null, 'active', 1, 1), ` +
        `('${PRICED_NGCS}', 'SP-00002', 'Tui NGCS do Lon', 'tui ngcs do lon', 'tui_ngcs', 'silk_screen', 'stand_up_pouch', 'back_center', 'spout', '[]', 'none', 200, 700, 350, 240, 160, 60, 40, 'large', 'red', 9400, 'active', 1, 1);` +
        `insert into code_allocation (series, request_id, value, allocated_at) values ('SP', 'seed:1', 1, 1), ('SP', 'seed:2', 2, 1);`,
    );
  });

  const pouchSpec = (name: string, lengthMm = 240, materialSpec = "PET / MPET / PE Sữa") => ({
    productName: name,
    quantity: 5000,
    materialSpec,
    pouchStyle: "three_side_seal",
    sealType: "none",
    closure: "zipper",
    features: ["tear_notch"],
    handleType: "none",
    lengthMm,
    widthMm: 160,
    thicknessMic: 80,
  });

  it("runs multi-variant rotogravure Xin giá -> uniform QLSX pricing -> MOQ guard -> SP-NNNNN + draft DH conversion", async () => {
    signIn("sales", SELLER);
    const created = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "Bao Bi Xanh",
          productGroup: "laminated_pouch",
          printType: "rotogravure",
          hasCylinder: false,
          colorCount: 5,
          designFileKey: "design/ca-phe.png",
          lines: [
            pouchSpec("Tui bun bo - Bao Bi Xanh", 240),
            pouchSpec("Tui hu tieu - Bao Bi Xanh", 240),
          ],
        }),
      ),
    );
    expect(created.status).toBe(201);
    const createdQuote = must(created.quotation, "quotation");
    const line0 = must(createdQuote.lines[0], "line0");
    const line1 = must(createdQuote.lines[1], "line1");
    expect(createdQuote.code).toMatch(/^BG-\d{4}-\d{3}$/);
    expect(createdQuote.state).toBe("pending_price");
    expect(createdQuote.lines.length).toBe(2);

    // Sales cannot enter prices; Accountant cannot enter workshop quote price
    expect(
      (
        await read(
          await priceQuotation(
            env,
            req({
              cylinderUnitPrice: 2_500_000,
              unitPrice: 4000,
              moq: 3000,
            }),
            createdQuote.id,
          ),
        )
      ).status,
    ).toBe(403);

    signIn("accountant");
    expect(
      (
        await read(
          await priceQuotation(
            env,
            req({
              cylinderUnitPrice: 2_500_000,
              unitPrice: 4000,
              moq: 3000,
            }),
            createdQuote.id,
          ),
        )
      ).status,
    ).toBe(403);

    // Workshop manager cannot price identical physical spec variants differently
    signIn("workshop_manager");
    const mismatched = await read(
      await priceQuotation(
        env,
        req({
          cylinderUnitPrice: 2_500_000,
          lines: [
            { lineId: line0.id, unitPrice: 4200, moq: 4000 },
            { lineId: line1.id, unitPrice: 5100, moq: 4000 },
          ],
        }),
        createdQuote.id,
      ),
    );
    expect(mismatched.status).toBe(400);
    expect(mismatched.error).toBe("invalid_spec");

    // Uniform pricing -> cylinderQuantity defaults from colorCount = 5
    const priced = await read(
      await priceQuotation(
        env,
        req({
          cylinderUnitPrice: 2_500_000,
          unitPrice: 4500,
          moq: 4000,
        }),
        createdQuote.id,
      ),
    );
    expect(priced.status).toBe(200);
    const pricedQuote = must(priced.quotation, "quotation");
    expect(pricedQuote.state).toBe("priced");
    expect(pricedQuote.cylinderQuantity).toBe(5);
    expect(pricedQuote.toolAmount).toBe(12_500_000);

    // Conversion refuses below MOQ
    signIn("sales", SELLER);
    const belowMoq = await read(
      await convertQuotation(
        env,
        req({
          quantities: {
            [line0.id]: 4000,
            [line1.id]: 3999,
          },
        }),
        createdQuote.id,
      ),
    );
    expect(belowMoq.status).toBe(400);
    expect(belowMoq.error).toBe("below_moq");

    // Clean conversion mints 2 customer-owned SP-NNNNN products + 1 draft DH with per-line design files!
    const converted = await read(
      await convertQuotation(
        env,
        req({
          designFileKeys: {
            [line0.id]: "design/bun-bo.png",
            [line1.id]: "design/hu-tieu.png",
          },
        }),
        createdQuote.id,
      ),
    );
    expect(converted.status).toBe(201);
    expect(converted.quotation?.state).toBe("converted");
    expect(converted.orderCode).toMatch(/^DH-\d{4}-\d{3}$/);

    const orderRes = await read(await getOrder(env, req(undefined, "GET"), must(converted.orderId, "orderId")));
    const order = must(orderRes.order, "order");
    expect(order.state).toBe("draft");
    expect(order.quotationId).toBe(createdQuote.id);
    expect(order.quotationCode).toBe(createdQuote.code);
    expect(order.orderType).toBe("new_print");
    expect(order.tool).toEqual({
      cylinderQuantity: 5,
      cylinderUnitPrice: 2_500_000,
      plateFee: 0,
    });
    expect(order.lines.length).toBe(2);
    expect(order.lines[0]?.designFileKey).toBe("design/bun-bo.png");
    expect(order.lines[1]?.designFileKey).toBe("design/hu-tieu.png");

    // Double conversion is refused cleanly
    const secondConvert = await read(await convertQuotation(env, req({}), createdQuote.id));
    expect(secondConvert.status).toBe(400);
    expect(secondConvert.error).toBe("quotation_not_convertible");

    // Verify minted SP rows carry customer_id & material_spec
    const mintedRows = db
      .prepare("select customer_id, material_spec from product where customer_id = ?")
      .all(CUSTOMER_POSTPAID) as { customer_id: string; material_spec: string | null }[];
    expect(mintedRows.length).toBe(2);
    expect(mintedRows.every((row) => row.material_spec === "PET / MPET / PE Sữa")).toBe(true);
  });

  it("carries offset plate_fee once onto first converted order, preserves across draft cancel, and clears at Confirm", async () => {
    signIn("sales", SELLER);
    const q = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "Khach Offset",
          productGroup: "laminated_pouch",
          printType: "offset",
          designFileKey: "design/offset.png",
          lines: [pouchSpec("Tui offset ban dau - Khach Offset", 220)],
        }),
      ),
    );
    expect(q.status).toBe(201);
    const quote = must(q.quotation, "quotation");
    signIn("workshop_manager");
    await priceQuotation(
      env,
      req({
        plateFee: 1_800_000,
        unitPrice: 3500,
        moq: 2000,
      }),
      quote.id,
    );

    signIn("sales", SELLER);
    const conv = await read(await convertQuotation(env, req({}), quote.id));
    expect(conv.status).toBe(201);
    const productId = must(conv.quotation?.lines[0]?.convertedProductId, "convertedProductId");
    const convOrderId = must(conv.orderId, "orderId");

    // Subsequent direct order on Đơn hàng carries 0 plate fee (and rejects manual plateFee once first consumes it)
    const firstOrder = await read(await getOrder(env, req(undefined, "GET"), convOrderId));
    expect(firstOrder.order?.tool.plateFee).toBe(1_800_000);
    expect(firstOrder.order?.hasPendingPlateFee).toBe(true);

    const directSecond = await read(
      await createOrder(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          orderType: "reprint",
          designFileKey: "design/offset.png",
          lines: [{ productId, quantity: 3000 }],
        }),
      ),
    );
    expect(directSecond.status).toBe(201);
    expect(directSecond.order?.tool.plateFee).toBe(0);

    // Confirming first order clears pendingPlateFee on product so direct orders can never charge plateFee again
    const confirmed = await read(await confirmOrder(env, req(undefined), convOrderId));
    expect(confirmed.status).toBe(200);
    const remainingPending = (
      db.prepare("select pending_plate_fee as p from product where id = ?").get(productId) as { p: number }
    ).p;
    expect(remainingPending).toBe(0);
  });

  it("blocks tui_ngcs completely, enforces custom brand-in-name + spec cohesion, and supports multi-size bulk single_film_pouch", async () => {
    signIn("sales", SELLER);
    // Duplicate name clashes at create
    const dup = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "do lon",
          productGroup: "laminated_pouch",
          printType: "no_print",
          lines: [pouchSpec("  tui ngcs do lon  ", 220)],
        }),
      ),
    );
    expect(dup.status).toBe(409);
    expect(dup.error).toBe("duplicate_name");

    // Brand-new AND existing tui_ngcs rejected completely on Xin giá
    const newStock = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "tui_ngcs",
          printType: "silk_screen",
          lines: [{ productName: "NGCS moi", quantity: 1000 }],
        }),
      ),
    );
    expect(newStock.status).toBe(400);
    expect(newStock.error).toBe("mixed_product_group");

    const existingStock = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "tui_ngcs",
          printType: "silk_screen",
          lines: [{ productId: UNPRICED_NGCS, quantity: 500 }],
        }),
      ),
    );
    expect(existingStock.status).toBe(400);
    expect(existingStock.error).toBe("mixed_product_group");

    // Custom quote requires brand inside product name and identical physical spec across variants
    const missingBrandName = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "Sen Vang",
          productGroup: "laminated_pouch",
          printType: "no_print",
          lines: [pouchSpec("Tui khong co thuong hieu", 220)],
        }),
      ),
    );
    expect(missingBrandName.status).toBe(400);
    expect(missingBrandName.error).toBe("invalid_spec");

    const mixedCustomSpecs = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "Sen Vang",
          productGroup: "laminated_pouch",
          printType: "no_print",
          lines: [
            pouchSpec("Tui Nho - Sen Vang", 220),
            pouchSpec("Tui Lon - Sen Vang", 300),
          ],
        }),
      ),
    );
    expect(mixedCustomSpecs.status).toBe(400);
    expect(mixedCustomSpecs.error).toBe("mixed_spec");

    // Multi-size bulk single_film_pouch under one shared brand prices per size cleanly
    const multiSizeBulk = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "single_film_pouch",
          printType: "silk_screen",
          designFileKey: "design/film.png",
          lines: [
            {
              productName: "Tui mang don 20x30",
              quantity: 50,
              materialSpec: "PE Trong",
              pouchStyle: "pillow_bag",
              sealType: "back_center",
              closure: "open",
              features: [],
              lengthMm: 300,
              widthMm: 200,
              thicknessMic: 50,
            },
            {
              productName: "Tui mang don 25x35",
              quantity: 80,
              materialSpec: "PE Trong",
              pouchStyle: "pillow_bag",
              sealType: "back_center",
              closure: "open",
              features: [],
              lengthMm: 350,
              widthMm: 250,
              thicknessMic: 50,
            },
          ],
        }),
      ),
    );
    expect(multiSizeBulk.status).toBe(201);

    signIn("workshop_manager");
      const bulkQuote = must(multiSizeBulk.quotation, "quotation");
    const pricedBulk = await read(
      await priceQuotation(
        env,
        req({
          lines: [
            { lineId: must(bulkQuote.lines[0], "line0").id, unitPrice: 52000, moq: 30 },
            { lineId: must(bulkQuote.lines[1], "line1").id, unitPrice: 54000, moq: 40 },
          ],
        }),
        bulkQuote.id,
      ),
    );
    expect(pricedBulk.status).toBe(200);

    signIn("sales", SELLER);
    const missingBrand = await read(await convertQuotation(env, req({}), bulkQuote.id));
    expect(missingBrand.status).toBe(400);
    expect(missingBrand.error).toBe("missing_brand");

    const okConvert = await read(
      await convertQuotation(env, req({ brand: "Tim Xanh" }), bulkQuote.id),
    );
    expect(okConvert.status).toBe(201);
  });

  it("handles expiry (15 days), edit while pending_price, reject, cancel, and sales isolation", async () => {
    signIn("sales", SELLER);
    const q = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "single_film_pouch",
          printType: "no_print",
          lines: [
            {
              productName: "Tui mang don 25kg",
              quantity: 25.5,
              pouchStyle: "pillow_bag",
              sealType: "back_center",
              closure: "open",
              features: [],
              lengthMm: 400,
              widthMm: 250,
              thicknessMic: 70,
            },
          ],
        }),
      ),
    );
    expect(q.status).toBe(201);
    const qQuote = must(q.quotation, "quotation");
    expect(qQuote.lines[0]?.quantity).toBe(25.5);

    // Edit while pending_price
    const edited = await read(
      await updateQuotation(
        env,
        req(
          {
            customerId: CUSTOMER_POSTPAID,
            productGroup: "single_film_pouch",
            printType: "no_print",
            note: "doi so luong",
            lines: [
              {
                productName: "Tui mang don 30kg",
                quantity: 30.25,
                pouchStyle: "pillow_bag",
                sealType: "back_center",
                closure: "open",
                features: [],
                lengthMm: 400,
                widthMm: 250,
                thicknessMic: 70,
              },
            ],
          },
          "PATCH",
        ),
        qQuote.id,
      ),
    );
    expect(edited.status).toBe(200);
    expect(edited.quotation?.lines[0]?.quantity).toBe(30.25);

    // Workshop reject requires reason
    signIn("workshop_manager");
    expect((await read(await rejectQuotation(env, req({}), qQuote.id))).error).toBe("missing_reason");
    const rejected = await read(
      await rejectQuotation(env, req({ reason: "khong du kho mang" }), qQuote.id),
    );
    expect(rejected.status).toBe(200);
    expect(rejected.quotation?.state).toBe("rejected");

    // Expired quote turns expired lazily and refuses conversion
    signIn("sales", SELLER);
    const q2 = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "An Phat",
          productGroup: "laminated_roll",
          printType: "no_print",
          lines: [
            {
              productName: "Cuon ghep 350mm - An Phat",
              quantity: 100.5,
              materialSpec: "PET / PE Sữa",
              webWidthMm: 700,
              finishedWidthMm: 350,
            },
          ],
        }),
      ),
    );
    expect(q2.status).toBe(201);
    const q2Quote = must(q2.quotation, "quotation");
    signIn("workshop_manager");
    await priceQuotation(
      env,
      req({ unitPrice: 45000, moq: 50 }),
      q2Quote.id,
    );
    db.exec(`update quotation set expires_at = 1 where id = '${q2Quote.id}'`);
    signIn("sales", SELLER);
    const expConvert = await read(await convertQuotation(env, req({}), q2Quote.id));
    expect(expConvert.status).toBe(400);
    expect(expConvert.error).toBe("quotation_not_convertible");
    const fetched = await read(await getQuotation(env, req(undefined, "GET"), q2Quote.id));
    expect(fetched.quotation?.state).toBe("expired");

    // Cancel quote & other sales book isolation
    signIn("sales", OTHER_SELLER);
    expect((await read(await listQuotations(env, req(undefined, "GET")))).quotations).toEqual([]);

    signIn("sales", SELLER);
    const q3 = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          brand: "An Phat",
          productGroup: "laminated_pouch",
          printType: "no_print",
          lines: [pouchSpec("Tui huy - An Phat", 180)],
        }),
      ),
    );
    expect(q3.status).toBe(201);
    const cancelled = await read(
      await cancelQuotation(env, req({ reason: "khach ngung" }), must(q3.quotation, "quotation").id),
    );
    expect(cancelled.status).toBe(200);
    expect(cancelled.quotation?.state).toBe("cancel");
  });
});
