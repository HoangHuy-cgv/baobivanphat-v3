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

import { cancelConfirmed, cancelDraft } from "./cancel.ts";
import { confirmOrder, enterPrice, sendOrder } from "./confirm.ts";
import { attachDesignFile, lockQuantity, noteOrderPurchase, orderHistory } from "./extras.ts";
import { createOrder, getOrder, listOrders } from "./orders.ts";
import { updateOrder } from "./update.ts";

const root = path.resolve(import.meta.dirname, "../../../..");

const SELLER = "employee-sales";
const OTHER_SELLER = "employee-sales-2";
const CUSTOMER = "customer-1";
const CUSTOMER_2 = "customer-2";
const PRICED = "product-priced";
const UNPRICED = "product-unpriced";
const NOBOM = "product-nobom";
const POUCH = "product-pouch";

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

let env: Env;
let db: DatabaseSync;

function request(body: unknown): Request {
  return new Request("http://local/api/sales/orders", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function answered(response: Response): Promise<{ status: number; error?: string; order?: any; orders?: any[]; changed?: number; children?: any[]; history?: any[] }> {
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: response.status, ...(body as object) } as {
    status: number;
    error?: string;
    order?: any;
    orders?: any[];
    changed?: number;
    children?: any[];
    history?: any[];
  };
}

function seed(): void {
  db.exec(
    `insert into partner (id, code, name, name_key, is_customer, customer_payment_mode, salesperson_id, is_supplier, status, created_at, updated_at) values ` +
      `('${CUSTOMER}', 'DT-00001', 'An Nhien Foods', 'an nhien foods', 1, 'prepaid', '${SELLER}', 0, 'active', 1, 1), ` +
      `('${CUSTOMER_2}', 'DT-00002', 'Binh Minh', 'binh minh', 1, 'prepaid', '${OTHER_SELLER}', 0, 'active', 1, 1)`,
  );
  const product = (
    id: string,
    code: string,
    name: string,
    key: string,
    group: string,
    print: string,
    spec: string,
    size: string,
    price: string,
  ) =>
    `('${id}', '${code}', '${name}', '${key}', '${group}', '${print}', ${spec}, '[]', 'none', 200, 700, 350, 240, 160, 60, 40, null, ${size}, ${price}, 'active', 1, 1)`;
  db.exec(
    `insert into product (id, code, name, name_key, product_group, print_type, pouch_style, seal_type, closure, features, handle_type, cut_pitch_mm, web_width_mm, finished_width_mm, length_mm, width_mm, thickness_mic, bottom_gusset_mm, side_gusset_mm, size_class, colour, selling_price, status, created_at, updated_at) values ` +
      product(PRICED, "SP-00001", "Tui NGCS do lon", "tui ngcs do lon", "tui_ngcs", "silk_screen", "'stand_up_pouch', 'back_center', 'spout'", "'large', 'red'", "9400") +
      `, ` +
      product(UNPRICED, "SP-00002", "Tui NGCS den lon", "tui ngcs den lon", "tui_ngcs", "silk_screen", "'stand_up_pouch', 'back_center', 'spout'", "'large', 'black'", "null") +
      `, ` +
      product(NOBOM, "SP-00003", "Tui NGCS vang lon", "tui ngcs vang lon", "tui_ngcs", "silk_screen", "'stand_up_pouch', 'back_center', 'spout'", "'large', 'yellow'", "9400") +
      `, ` +
      product(POUCH, "SP-00004", "Tui ghep", "tui ghep", "laminated_pouch", "rotogravure", "'three_side_seal', 'none', 'open'", "null, null", "5000"),
  );
  db.exec(
    `insert into product_component (id, product_id, version, material_id, quantity_micros, created_at) values ` +
      `('bom-1', '${PRICED}', 1, 'material-1', 1000000, 1), ` +
      `('bom-2', '${UNPRICED}', 1, 'material-1', 1000000, 1), ` +
      `('bom-3', '${POUCH}', 1, 'material-1', 1000000, 1)`,
  );
}

beforeEach(() => {
  const directory = mkdtempSync(path.join(os.tmpdir(), "v3-sales-"));
  db = new DatabaseSync(path.join(directory, "sales.sqlite"));
  applyMigrations(db);
  db.exec("pragma foreign_keys = on");
  env = envFor(db);
  seed();
});

async function draftOf(lines: unknown[], extra: Record<string, unknown> = {}): Promise<any> {
  signIn("sales", SELLER);
  const response = await answered(
    await createOrder(env, request({ customerId: CUSTOMER, brand: "An Nhien", lines, ...extra })),
  );
  expect(response.status).toBe(201);
  return response.order;
}

function setProductPrice(productId: string, price: number): void {
  db.exec(`update product set selling_price = ${price} where id = '${productId}'`);
}

describe("draft and confirm", () => {
  it("creates a draft with an unpriced line under one DH code", async () => {
    signIn("sales", SELLER);
    const response = await answered(
      await createOrder(env, request({ customerId: CUSTOMER, brand: "An Nhien", lines: [{ productId: UNPRICED, quantity: 1000 }] })),
    );
    expect(response.status).toBe(201);
    expect(response.order.code).toMatch(/^DH-\d{4}-\d{3}$/);
    expect(response.order.state).toBe("draft");
    expect(response.order.lines[0].unitPrice).toBeNull();
    expect(response.order.missingPrice).toBe(true);
  });

  it("creates straight sale with the receivable at the order total", async () => {
    signIn("sales", SELLER);
    const response = await answered(
      await createOrder(
        env,
        request({
          customerId: CUSTOMER,
          brand: "An Nhien",
          designFileKey: "design/a.png",
          lines: [{ productId: PRICED, quantity: 1000 }],
        }),
      ),
    );
    expect(response.status).toBe(201);
    expect(response.order.state).toBe("sale");
    expect(response.order.orderTotal).toBe(10_152_000);
    expect(response.order.orderReceivable).toBe(10_152_000);
    expect(response.order.lines[0].bomVersion).toBe(1);
  });

  it("refuses a draft for an unknown customer and for another seller book", async () => {
    signIn("sales", SELLER);
    const unknown = await answered(
      await createOrder(env, request({ customerId: "nobody", lines: [{ productId: PRICED, quantity: 1 }] })),
    );
    expect(unknown.status).toBe(400);
    expect(unknown.error).toBe("invalid_customer");
    const other = await answered(
      await createOrder(env, request({ customerId: CUSTOMER_2, lines: [{ productId: PRICED, quantity: 1 }] })),
    );
    expect(other.status).toBe(403);
  });

  it("refuses the warehouse on every sales write", async () => {
    signIn("warehouse");
    const response = await answered(
      await createOrder(env, request({ customerId: CUSTOMER, lines: [{ productId: PRICED, quantity: 1 }] })),
    );
    expect(response.status).toBe(403);
    expect(await listOrders(env, request(undefined)).then((r: Response) => r.status)).toBe(403);
  });

  it("runs the confirm gate in order", async () => {
    const draft = await draftOf([{ productId: UNPRICED, quantity: 1000 }]);
    signIn("sales", SELLER);
    const missing = await answered(await confirmOrder(env, request(undefined), draft.id));
    expect(missing.status).toBe(400);
    expect(missing.error).toBe("line_missing_price");

    signIn("director");
    const priced = await answered(await enterPrice(env, request({ lineId: draft.lines[0].id, unitPrice: 9400 }), draft.id));
    expect(priced.status).toBe(200);
    setProductPrice(UNPRICED, 9400);
    const noFile = await answered(await confirmOrder(env, request(undefined), draft.id));
    expect(noFile.error).toBe("missing_design_file");

    await answered(await attachDesignFile(env, request({ key: "design/a.png" }), draft.id));
    const done = await answered(await confirmOrder(env, request(undefined), draft.id));
    expect(done.status).toBe(200);
    expect(done.order.state).toBe("sale");
  });

  it("refuses confirm without a brand, on mixed routes, and on an unsaleable product", async () => {
    signIn("sales", SELLER);
    const noBrand = await answered(
      await createOrder(
        env,
        request({ customerId: CUSTOMER, designFileKey: "design/a.png", lines: [{ productId: PRICED, quantity: 10 }] }),
      ),
    );
    expect(noBrand.status).toBe(400);
    expect(noBrand.error).toBe("missing_brand");

    const mixedBase = await draftOf([{ productId: UNPRICED, quantity: 10 }], { designFileKey: "design/a.png" });
    signIn("sales", SELLER);
    const patched = await answered(
      await updateOrder(
        env,
        request({
          lines: [
            { productId: PRICED, quantity: 10, unitPrice: 9400 },
            { productId: POUCH, quantity: 10, unitPrice: 5000, route: "in_house" },
          ],
        }),
        mixedBase.id,
      ),
    );
    expect(patched.status).toBe(200);
    const mixedAnswer = await answered(await confirmOrder(env, request(undefined), mixedBase.id));
    expect(mixedAnswer.error).toBe("mixed_route");

    const unsaleableBase = await draftOf([{ productId: NOBOM, quantity: 10 }, { productId: UNPRICED, quantity: 10 }], {
      designFileKey: "design/a.png",
    });
    signIn("director");
    for (const line of unsaleableBase.lines as { id: string }[]) {
      const priced = await answered(await enterPrice(env, request({ lineId: line.id, unitPrice: 9400 }), unsaleableBase.id));
      expect(priced.status).toBe(200);
    }
    signIn("sales", SELLER);
    const unsaleableAnswer = await answered(await confirmOrder(env, request(undefined), unsaleableBase.id));
    expect(unsaleableAnswer.error).toBe("product_not_saleable");
  });

  it("refuses confirm after the product or the customer leaves the active list", async () => {
    const draft = await draftOf([{ productId: UNPRICED, quantity: 10 }], { designFileKey: "design/a.png" });
    signIn("director");
    const priced = await answered(await enterPrice(env, request({ lineId: draft.lines[0].id, unitPrice: 9400 }), draft.id));
    expect(priced.status).toBe(200);
    setProductPrice(UNPRICED, 9400);
    db.exec(`update product set status = 'inactive' where id = '${UNPRICED}'`);
    signIn("sales", SELLER);
    const inactiveProduct = await answered(await confirmOrder(env, request(undefined), draft.id));
    expect(inactiveProduct.status).toBe(400);
    expect(inactiveProduct.error).toBe("product_not_saleable");
    db.exec(`update product set status = 'active' where id = '${UNPRICED}'`);
    db.exec(`update partner set status = 'inactive' where id = '${CUSTOMER}'`);
    const inactiveCustomer = await answered(await confirmOrder(env, request(undefined), draft.id));
    expect(inactiveCustomer.status).toBe(400);
    expect(inactiveCustomer.error).toBe("invalid_customer");
  });

  it("names a wrong state without pretending an amend path exists", async () => {
    const draft = await draftOf([{ productId: UNPRICED, quantity: 10 }]);
    signIn("sales", SELLER);
    const sent = await answered(await sendOrder(env, request(undefined), draft.id));
    expect(sent.status).toBe(200);
    const resent = await answered(await sendOrder(env, request(undefined), draft.id));
    expect(resent.status).toBe(200);
    signIn("director");
    await answered(await attachDesignFile(env, request({ key: "design/a.png" }), draft.id));
    const cancelled = await answered(await cancelDraft(env, request(undefined), draft.id));
    expect(cancelled.status).toBe(200);
    const resend = await answered(await sendOrder(env, request(undefined), draft.id));
    expect(resend.status).toBe(400);
    expect(resend.error).toBe("invalid_order_state");
  });

  it("locks a reprint to the file of the most recent completed order", async () => {
    const draft = await draftOf([{ productId: UNPRICED, quantity: 10 }], {
      orderType: "reprint",
      designFileKey: "design/a.png",
    });
    signIn("director");
    const priced = await answered(
      await enterPrice(env, request({ lineId: draft.lines[0].id, unitPrice: 9400 }), draft.id),
    );
    expect(priced.status).toBe(200);
    setProductPrice(UNPRICED, 9400);
    signIn("sales", SELLER);
    const response = await answered(await confirmOrder(env, request(undefined), draft.id));
    expect(response.status).toBe(409);
    expect(response.error).toBe("reprint_lock_unresolved");
  });

  it("keeps the first sent_at across resends", async () => {
    const draft = await draftOf([{ productId: UNPRICED, quantity: 10 }]);
    signIn("sales", SELLER);
    const first = await answered(await sendOrder(env, request(undefined), draft.id));
    const second = await answered(await sendOrder(env, request(undefined), draft.id));
    expect(first.status).toBe(200);
    expect(second.order.firstSentAt).toBe(first.order.firstSentAt);
    expect(second.order.sentAt).not.toBeNull();
  });

  it("lets sales adjust a tui_ngcs line at or above its catalog selling price and refuses below", async () => {
    signIn("sales", SELLER);
    const below = await answered(
      await createOrder(
        env,
        request({
          customerId: CUSTOMER,
          brand: "An Nhien",
          designFileKey: "design/a.png",
          lines: [{ productId: PRICED, quantity: 1000, unitPrice: 9300 }],
        }),
      ),
    );
    expect(below.status).toBe(400);
    expect(below.error).toBe("invalid_unit_price");

    const above = await answered(
      await createOrder(
        env,
        request({
          customerId: CUSTOMER,
          brand: "An Nhien",
          designFileKey: "design/a.png",
          lines: [{ productId: PRICED, quantity: 1000, unitPrice: 9800 }],
        }),
      ),
    );
    expect(above.status).toBe(201);
    expect(above.order.lines[0].unitPrice).toBe(9800);
  });
});

describe("correction tiers", () => {
  async function confirmed(): Promise<any> {
    signIn("sales", SELLER);
    const created = await answered(
      await createOrder(
        env,
        request({
          customerId: CUSTOMER,
          brand: "An Nhien",
          designFileKey: "design/a.png",
          lines: [{ productId: PRICED, quantity: 1000 }],
        }),
      ),
    );
    expect(created.status).toBe(201);
    return created.order;
  }

  it("lets the director change two fields with two change rows before PO, and locks after PO", async () => {
    const order = await confirmed();
    signIn("sales", SELLER);
    const salesEdit = await answered(
      await updateOrder(env, request({ lines: [{ id: order.lines[0].id, productId: PRICED, quantity: 900 }] }), order.id),
    );
    expect(salesEdit.status).toBe(403);
    signIn("accountant");
    const accountantEdit = await answered(
      await updateOrder(env, request({ lines: [{ id: order.lines[0].id, productId: PRICED, quantity: 900 }] }), order.id),
    );
    expect(accountantEdit.status).toBe(403);
    signIn("director");
    const noReason = await answered(
      await updateOrder(env, request({ lines: [{ id: order.lines[0].id, productId: PRICED, quantity: 900 }] }), order.id),
    );
    expect(noReason.status).toBe(400);
    expect(noReason.error).toBe("missing_reason");
    const tier2 = await answered(
      await updateOrder(env, request({ reason: "doi", brand: "Khac" }), order.id),
    );
    expect(tier2.status).toBe(400);
    expect(tier2.error).toBe("needs_cancel_amend");
    const edit = await answered(
      await updateOrder(
        env,
        request({
          reason: "khach doi",
          lines: [{ id: order.lines[0].id, productId: PRICED, quantity: 1200, unitPrice: 9500 }],
        }),
        order.id,
      ),
    );
    expect(edit.status).toBe(200);
    expect(edit.changed).toBe(2);
    const history = await answered(await orderHistory(env, request(undefined), order.id));
    const lineRows = ((history as unknown as { lines: { history: unknown[] }[] }).lines).flatMap((entry) => entry.history);
    expect(lineRows.length).toBe(2);

    signIn("accountant");
    await answered(await noteOrderPurchase(env, request(undefined), order.id));
    signIn("director");
    const lockedAfterPo = await answered(
      await updateOrder(
        env,
        request({
          reason: "sau khi co PO",
          lines: [{ id: order.lines[0].id, productId: PRICED, quantity: 1300, unitPrice: 9500 }],
        }),
        order.id,
      ),
    );
    expect(lockedAfterPo.status).toBe(400);
    expect(lockedAfterPo.error).toBe("line_locked_by_child");
  });
});

describe("quantity lock and cancel", () => {
  async function confirmed(): Promise<any> {
    signIn("sales", SELLER);
    const created = await answered(
      await createOrder(
        env,
        request({
          customerId: CUSTOMER,
          brand: "An Nhien",
          designFileKey: "design/a.png",
          lines: [{ productId: PRICED, quantity: 1000 }],
        }),
      ),
    );
    return created.order;
  }

  it("sets and updates the settled quantity on a line and moves the amount to the settlement total", async () => {
    const order = await confirmed();
    signIn("accountant");
    const locked = await answered(await lockQuantity(env, request({ quantity: 900 }), order.lines[0].id));
    expect(locked.status).toBe(201);
    expect(locked.order.lines[0].ledger.locked).toBe(900);
    expect(locked.order.lines[0].ledger.remaining).toBe(900);
    expect(locked.order.orderTotal).toBe(10_152_000);
    expect(locked.order.settlementTotal).toBe(9_136_800);
    expect(locked.order.amountToCollect).toBe(9_136_800);
    expect(locked.order.state).toBe("sale");
    const updated = await answered(await lockQuantity(env, request({ quantity: 870 }), order.lines[0].id));
    expect(updated.status).toBe(200);
    expect(updated.order.lines[0].ledger.locked).toBe(870);
    expect(updated.order.amountToCollect).toBe(8_832_240);
  });

  it("cancels a draft, then cancels a clean sale, and lists live children", async () => {
    const draft = await draftOf([{ productId: UNPRICED, quantity: 10 }]);
    signIn("sales", SELLER);
    const closed = await answered(await cancelDraft(env, request(undefined), draft.id));
    expect(closed.status).toBe(200);
    expect(closed.order.state).toBe("cancel");

    const order = await confirmed();
    const refused = await answered(await cancelConfirmed(env, request(undefined), order.id));
    expect(refused.status).toBe(403);
    signIn("director");
    const cancelled = await answered(await cancelConfirmed(env, request(undefined), order.id));
    expect(cancelled.status).toBe(200);
    expect(cancelled.order.state).toBe("cancel");

    const second = await confirmed();
    signIn("accountant");
    await answered(await noteOrderPurchase(env, request(undefined), second.id));
    signIn("director");
    const blocked = await answered(await cancelConfirmed(env, request(undefined), second.id));
    expect(blocked.status).toBe(409);
    expect(blocked.error).toBe("live_children");
    expect(blocked.children?.[0]?.kind).toBe("purchase_order");
  });
});

describe("sales visibility", () => {
  it("keeps another seller book closed", async () => {
    await draftOf([{ productId: UNPRICED, quantity: 10 }]);
    signIn("sales", OTHER_SELLER);
    const listed = await answered(await listOrders(env, request(undefined)));
    expect(listed.orders).toEqual([]);
    signIn("director");
    const all = await answered(await listOrders(env, request(undefined)));
    expect(all.orders?.length).toBe(1);
  });
});
