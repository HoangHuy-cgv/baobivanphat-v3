import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { salesOrder, salesOrderLine } from "../schema.ts";
import {
  confirmGate,
  parseUnitPrice,
  SalesError,
} from "../model/order.ts";
import { readCustomer, readProducts } from "../../catalog/public.ts";
import { fail, loadBundle, ownOrder, viewOf } from "./orders.ts";
import { recordFields } from "./order-view.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
  type SalesSession,
} from "./session.ts";

const DRAFT_ACTION = "create_or_edit_draft" as const;
const PRICE_ACTION = "enter_or_approve_draft_price" as const;

type Bundle = NonNullable<Awaited<ReturnType<typeof loadBundle>>>;

type ScopedBundle =
  | { kind: "missing" }
  | { kind: "outside"; bundle: Bundle }
  | { kind: "ok"; bundle: Bundle };

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { salesOrder, salesOrderLine } });
}

function textOf(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  return value.trim();
}

async function scopedBundle(
  env: Env,
  session: SalesSession,
  orderId: string,
): Promise<ScopedBundle> {
  const bundle = await loadBundle(env, orderId);
  if (!bundle) return { kind: "missing" };
  const customer = await readCustomer(env, bundle.order.customerId);
  if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) {
    return { kind: "outside", bundle };
  }
  return { kind: "ok", bundle };
}

export async function enterPrice(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  if (!allowed(session, PRICE_ACTION)) return forbidden();
  try {
    const scoped = await scopedBundle(env, session, orderId);
    if (scoped.kind === "missing") return fail(new SalesError("order_not_found", `${orderId} names no order`));
    if (scoped.kind === "outside") return forbidden();
    const bundle = scoped.bundle;
    if (bundle.order.state !== "draft") {
      return fail(new SalesError("invalid_order_state", "only a draft line takes a requested price"));
    }
    const body = (await readJson(request)) as Record<string, unknown> | null;
    const lineId = body !== null && typeof body === "object" && typeof body.lineId === "string" ? body.lineId : "";
    const stored = bundle.lines.find((line) => line.id === lineId);
    if (!stored) throw new SalesError("line_not_found", `${lineId} is no line of this order`);
    const price = parseUnitPrice(body !== null && typeof body === "object" ? body.unitPrice : null);
    if (price === null) throw new SalesError("invalid_unit_price", "a requested price is above zero");
    const reason = body !== null && typeof body === "object" ? textOf(body.reason) : null;
    await dbFor(env)
      .update(salesOrderLine)
      .set({ unitPrice: price, updatedAt: new Date() })
      .where(eq(salesOrderLine.id, stored.id));
    await recordFields(
      env,
      session.actor,
      "sales_order_line",
      stored.id,
      [{ field: "unit_price", before: stored.unitPrice === null ? null : String(stored.unitPrice), after: String(price) }],
      reason,
    );
    const fresh = await loadBundle(env, orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    return json({ order: await viewOf(env, fresh), changed: 1 }, 200);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}

export async function findReprintLock(env: Env, productIds: string[]): Promise<string | null> {
  if (productIds.length === 0) return null;
  const db = dbFor(env);
  const rows = await db.select().from(salesOrder).where(eq(salesOrder.state, "sale")).all();
  rows.sort((left, right) => Number(right.updatedAt) - Number(left.updatedAt));
  for (const row of rows) {
    const bundle = await loadBundle(env, row.id);
    if (!bundle) continue;
    if (!productIds.some((id) => bundle.lines.some((line) => line.productId === id))) continue;
    const view = await viewOf(env, bundle);
    if (!view.completed || !view.designFileKey) continue;
    return view.designFileKey;
  }
  return null;
}

export async function confirmOrder(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  if (!allowed(session, DRAFT_ACTION)) return forbidden();
  try {
    const scoped = await scopedBundle(env, session, orderId);
    if (scoped.kind === "missing") return fail(new SalesError("order_not_found", `${orderId} names no order`));
    if (scoped.kind === "outside") return forbidden();
    const bundle = scoped.bundle;
    if (bundle.order.state !== "draft") {
      return fail(new SalesError("invalid_order_state", "only a draft is confirmed"));
    }
    const customer = await readCustomer(env, bundle.order.customerId);
    if (!customer || !customer.active) {
      return fail(new SalesError("invalid_customer", "that customer left the active list"));
    }
    const products = await readProducts(env, bundle.lines.map((line) => line.productId));
    const saleable = new Map(
      bundle.lines.map((line) => {
        const product = products.get(line.productId);
        return [line.productId, { hasBom: product?.hasBom ?? false, hasTag: product?.hasTag ?? false, active: product?.active ?? false }];
      }),
    );
    const gate = confirmGate(
      bundle.lines.map((line) => ({
        productGroup: line.productGroup,
        printType: line.printType,
        route: line.route,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        productId: line.productId,
      })),
      {
        brand: bundle.order.brand,
        designFileKey: bundle.order.designFileKey,
        orderType: bundle.order.orderType,
        lockFileKey:
          bundle.order.orderType === "reprint"
            ? await findReprintLock(env, bundle.lines.map((line) => line.productId))
            : null,
        products: saleable,
      },
    );
    if (gate) return fail(new SalesError(gate, gate));
    const patch: Partial<{ designFileKey: string | null }> = {};
    if (bundle.order.orderType === "reprint" && bundle.order.designFileKey === null) {
      patch.designFileKey = await findReprintLock(env, bundle.lines.map((line) => line.productId));
    }
    const now = new Date();
    await dbFor(env)
      .update(salesOrder)
      .set({ ...patch, state: "sale", updatedAt: now })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(env, session.actor, "sales_order", bundle.order.id, [
      { field: "state", before: "draft", after: "sale" },
    ]);
    const fresh = await loadBundle(env, orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    return json({ order: await viewOf(env, fresh) }, 200);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}
