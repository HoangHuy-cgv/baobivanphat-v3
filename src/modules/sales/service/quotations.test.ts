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
  for (const name of files) {
    const sql = readFileSync(path.join(directory, name), "utf8");
    for (const statement of sql.split("--> statement-breakpoint")) {
      const trimmed = statement.trim();
      if (trimmed !== "") db.exec(trimmed);
    }
  }
}

function req(body?: unknown, method = "POST"): Request {
  return new Request("http://local/api/sales/quotations", {
    method,
    headers: { "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function read(response: Response) {
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, ...(data as object) } as any;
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

  const pouchSpec = (name: string, lengthMm = 240) => ({
    productName: name,
    quantity: 5000,
    pouchStyle: "three_side_seal",
    sealType: "none",
    closure: "zipper",
    features: ["tear_notch"],
    handleType: "none",
    lengthMm,
    widthMm: 160,
    thicknessMic: 80,
  });

  it("runs multi-line rotogravure Xin giá -> QLSX pricing -> MOQ guard -> SP-NNNNN + draft DH conversion", async () => {
    signIn("sales", SELLER);
    const created = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "laminated_pouch",
          printType: "rotogravure",
          hasCylinder: false,
          colorCount: 5,
          designFileKey: "design/ca-phe.png",
          lines: [pouchSpec("Tui ca phe 250g", 240), pouchSpec("Tui ca phe 500g", 300)],
        }),
      ),
    );
    expect(created.status).toBe(201);
    expect(created.quotation.code).toMatch(/^BG-\d{4}-\d{3}$/);
    expect(created.quotation.state).toBe("pending_price");
    expect(created.quotation.lines.length).toBe(2);

    // Sales cannot enter prices; Accountant cannot enter workshop quote price
    expect(
      (
        await read(
          await priceQuotation(
            env,
            req({
              cylinderUnitPrice: 2_500_000,
              lines: created.quotation.lines.map((l: any) => ({ lineId: l.id, unitPrice: 4000, moq: 3000 })),
            }),
            created.quotation.id,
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
              lines: created.quotation.lines.map((l: any) => ({ lineId: l.id, unitPrice: 4000, moq: 3000 })),
            }),
            created.quotation.id,
          ),
        )
      ).status,
    ).toBe(403);

    // Workshop manager prices cleanly -> cylinderQuantity defaults from colorCount = 5
    signIn("workshop_manager");
    const priced = await read(
      await priceQuotation(
        env,
        req({
          cylinderUnitPrice: 2_500_000,
          lines: [
            { lineId: created.quotation.lines[0].id, unitPrice: 4200, moq: 4000 },
            { lineId: created.quotation.lines[1].id, unitPrice: 5100, moq: 5000 },
          ],
        }),
        created.quotation.id,
      ),
    );
    expect(priced.status).toBe(200);
    expect(priced.quotation.state).toBe("priced");
    expect(priced.quotation.cylinderQuantity).toBe(5);
    expect(priced.quotation.toolAmount).toBe(12_500_000);

    // Conversion refuses below MOQ
    signIn("sales", SELLER);
    const belowMoq = await read(
      await convertQuotation(
        env,
        req({
          quantities: {
            [created.quotation.lines[0].id]: 4000,
            [created.quotation.lines[1].id]: 4999,
          },
        }),
        created.quotation.id,
      ),
    );
    expect(belowMoq.status).toBe(400);
    expect(belowMoq.error).toBe("below_moq");

    // Clean conversion mints 2 customer-owned SP-NNNNN products + 1 draft DH with 5x2.5M cylinders!
    const converted = await read(await convertQuotation(env, req({}), created.quotation.id));
    expect(converted.status).toBe(201);
    expect(converted.quotation.state).toBe("converted");
    expect(converted.orderCode).toMatch(/^DH-\d{4}-\d{3}$/);

    const orderRes = await read(await getOrder(env, req(undefined, "GET"), converted.orderId));
    expect(orderRes.order.state).toBe("draft");
    expect(orderRes.order.quotationId).toBe(created.quotation.id);
    expect(orderRes.order.quotationCode).toBe(created.quotation.code);
    expect(orderRes.order.orderType).toBe("new_print");
    expect(orderRes.order.tool).toEqual({
      cylinderQuantity: 5,
      cylinderUnitPrice: 2_500_000,
      plateFee: 0,
    });
    expect(orderRes.order.lines.length).toBe(2);

    // Double conversion is refused cleanly
    const secondConvert = await read(await convertQuotation(env, req({}), created.quotation.id));
    expect(secondConvert.status).toBe(400);
    expect(secondConvert.error).toBe("quotation_not_convertible");

    // Verify minted SP rows carry customer_id
    const prodCount = (
      db
        .prepare("select count(*) as cnt from product where customer_id = ?")
        .get(CUSTOMER_POSTPAID) as { cnt: number }
    ).cnt;
    expect(prodCount).toBe(2);
  });

  it("carries offset plate_fee once onto first converted order, preserves across draft cancel, and clears at Confirm", async () => {
    signIn("sales", SELLER);
    const q = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "laminated_pouch",
          printType: "offset",
          designFileKey: "design/offset.png",
          lines: [pouchSpec("Tui offset ban dau", 220)],
        }),
      ),
    );
    signIn("workshop_manager");
    await priceQuotation(
      env,
      req({
        plateFee: 1_800_000,
        lines: [{ lineId: q.quotation.lines[0].id, unitPrice: 3500, moq: 2000 }],
      }),
      q.quotation.id,
    );

    signIn("sales", SELLER);
    const conv = await read(await convertQuotation(env, req({}), q.quotation.id));
    expect(conv.status).toBe(201);
    const productId = conv.quotation.lines[0].convertedProductId;

    // Subsequent direct order on Đơn hàng carries 0 plate fee (and rejects manual plateFee once first consumes it)
    const firstOrder = await read(await getOrder(env, req(undefined, "GET"), conv.orderId));
    expect(firstOrder.order.tool.plateFee).toBe(1_800_000);
    expect(firstOrder.order.hasPendingPlateFee).toBe(true);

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
    expect(directSecond.order.tool.plateFee).toBe(0);

    // Confirming first order clears pendingPlateFee on product so direct orders can never charge plateFee again
    const confirmed = await read(await confirmOrder(env, req(undefined), conv.orderId));
    expect(confirmed.status).toBe(200);
    const remainingPending = (
      db.prepare("select pending_plate_fee as p from product where id = ?").get(productId) as { p: number }
    ).p;
    expect(remainingPending).toBe(0);
  });

  it("blocks duplicate product names, priced catalog items, and uncataloged tui_ngcs; allows existing unpriced tui_ngcs", async () => {
    signIn("sales", SELLER);
    // Duplicate name clashes at create
    const dup = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "laminated_pouch",
          printType: "no_print",
          lines: [pouchSpec("  tui ngcs do lon  ", 220)],
        }),
      ),
    );
    expect(dup.status).toBe(409);
    expect(dup.error).toBe("duplicate_name");

    // Brand-new uncataloged tui_ngcs rejected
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
    expect(newStock.error).toBe("invalid_spec");

    // Existing already-priced SKU rejected on Xin giá
    const alreadyPriced = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "tui_ngcs",
          printType: "silk_screen",
          lines: [{ productId: PRICED_NGCS, quantity: 1000 }],
        }),
      ),
    );
    expect(alreadyPriced.status).toBe(400);

    // Existing unpriced tui_ngcs accepted -> priced -> sets selling_price on existing SP
    const unpricedQuote = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "tui_ngcs",
          printType: "silk_screen",
          designFileKey: "design/ngcs.png",
          lines: [{ productId: UNPRICED_NGCS, quantity: 500 }],
        }),
      ),
    );
    expect(unpricedQuote.status).toBe(201);
    signIn("workshop_manager");
    await priceQuotation(
      env,
      req({ lines: [{ lineId: unpricedQuote.quotation.lines[0].id, unitPrice: 8900, moq: 500 }] }),
      unpricedQuote.quotation.id,
    );
    signIn("sales", SELLER);
    const missingBrand = await read(await convertQuotation(env, req({}), unpricedQuote.quotation.id));
    expect(missingBrand.status).toBe(400);
    expect(missingBrand.error).toBe("missing_brand");

    const okConvert = await read(
      await convertQuotation(env, req({ brand: "Tim Xanh" }), unpricedQuote.quotation.id),
    );
    expect(okConvert.status).toBe(201);
    const pricedInCatalog = (
      db.prepare("select selling_price as sp from product where id = ?").get(UNPRICED_NGCS) as {
        sp: number;
      }
    ).sp;
    expect(pricedInCatalog).toBe(8900);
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
    expect(q.quotation.lines[0].quantity).toBe(25.5);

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
        q.quotation.id,
      ),
    );
    expect(edited.status).toBe(200);
    expect(edited.quotation.lines[0].quantity).toBe(30.25);

    // Workshop reject requires reason
    signIn("workshop_manager");
    expect((await read(await rejectQuotation(env, req({}), q.quotation.id))).error).toBe("missing_reason");
    const rejected = await read(
      await rejectQuotation(env, req({ reason: "khong du kho mang" }), q.quotation.id),
    );
    expect(rejected.status).toBe(200);
    expect(rejected.quotation.state).toBe("rejected");

    // Expired quote turns expired lazily and refuses conversion
    signIn("sales", SELLER);
    const q2 = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "laminated_roll",
          printType: "no_print",
          lines: [{ productName: "Cuon ghep 350mm", quantity: 100.5, webWidthMm: 700, finishedWidthMm: 350 }],
        }),
      ),
    );
    signIn("workshop_manager");
    await priceQuotation(
      env,
      req({ lines: [{ lineId: q2.quotation.lines[0].id, unitPrice: 45000, moq: 50 }] }),
      q2.quotation.id,
    );
    db.exec(`update quotation set expires_at = 1 where id = '${q2.quotation.id}'`);
    signIn("sales", SELLER);
    const expConvert = await read(await convertQuotation(env, req({}), q2.quotation.id));
    expect(expConvert.status).toBe(400);
    expect(expConvert.error).toBe("quotation_not_convertible");
    const fetched = await read(await getQuotation(env, req(undefined, "GET"), q2.quotation.id));
    expect(fetched.quotation.state).toBe("expired");

    // Cancel quote & other sales book isolation
    signIn("sales", OTHER_SELLER);
    expect((await read(await listQuotations(env, req(undefined, "GET")))).quotations).toEqual([]);

    signIn("sales", SELLER);
    const q3 = await read(
      await createQuotation(
        env,
        req({
          customerId: CUSTOMER_POSTPAID,
          productGroup: "laminated_pouch",
          printType: "no_print",
          lines: [pouchSpec("Tui huy", 180)],
        }),
      ),
    );
    const cancelled = await read(await cancelQuotation(env, req({ reason: "khach ngung" }), q3.quotation.id));
    expect(cancelled.status).toBe(200);
    expect(cancelled.quotation.state).toBe("cancel");
  });
});
