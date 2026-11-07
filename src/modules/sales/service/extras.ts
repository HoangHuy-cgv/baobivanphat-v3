import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { listChanges, type Env } from "../../platform/public.ts";
import { salesOrder, salesOrderLine, salesQuantityLock } from "../schema.ts";
import { SalesError } from "../model/order.ts";
import { listCustomers, listProducts, readCustomer } from "./catalog-read.ts";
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
} from "./session.ts";

const DESIGN_ACTION = "attach_or_replace_design_file" as const;
const LOCK_ACTION = "record_quantity_lock" as const;
const PURCHASE_ACTION = "create_order_driven_purchase_order" as const;

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { salesOrder, salesOrderLine, salesQuantityLock } });
}

function textOf(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  return value.trim();
}

export async function attachDesignFile(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, DESIGN_ACTION)) return forbidden();
  try {
    const bundle = await loadBundle(env, orderId);
    if (!bundle) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    const customer = await readCustomer(env, bundle.order.customerId);
    if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) return forbidden();
    if (bundle.order.state === "cancel") {
      return fail(new SalesError("invalid_order_state", "a cancelled order takes no new file"));
    }
    const body = (await readJson(request)) as Record<string, unknown> | null;
    const key = body !== null && typeof body === "object" ? textOf(body.key) : null;
    if (key === null) throw new SalesError("missing_design_file", "a design file names its key");
    await dbFor(env)
      .update(salesOrder)
      .set({ designFileKey: key, designFileAt: new Date(), updatedAt: new Date() })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(env, session.actor, "sales_order", bundle.order.id, [
      { field: "design_file_key", before: bundle.order.designFileKey, after: key },
    ]);
    const fresh = await loadBundle(env, orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    return json({ order: await viewOf(env, fresh) }, 200);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}

export async function lockQuantity(env: Env, request: Request, lineId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  if (!allowed(session, LOCK_ACTION)) return forbidden();
  try {
    const line = await dbFor(env).select().from(salesOrderLine).where(eq(salesOrderLine.id, lineId)).get();
    if (!line) throw new SalesError("line_not_found", `${lineId} is no order line`);
    const bundle = await loadBundle(env, line.orderId);
    if (!bundle) return fail(new SalesError("order_not_found", `${line.orderId} names no order`));
    if (bundle.order.state !== "sale") {
      throw new SalesError("lock_needs_sale", "the quantity lock lands on a confirmed order");
    }
    const existing = await dbFor(env)
      .select()
      .from(salesQuantityLock)
      .where(eq(salesQuantityLock.lineId, lineId))
      .get();
    const body = (await readJson(request)) as Record<string, unknown> | null;
    const raw = body !== null && typeof body === "object" ? body.quantity : null;
    const quantity = typeof raw === "string" ? Number(raw) : (raw as number);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new SalesError("invalid_lock_quantity", "a locked quantity is a whole number above zero");
    }
    if (line.productGroup === "laminated_roll" && quantity > line.quantity) {
      throw new SalesError("invalid_lock_quantity", "a roll locks no more than its ordered metres");
    }
    if (existing) {
      await dbFor(env)
        .update(salesQuantityLock)
        .set({ quantity, actorId: session.actor.userId, at: new Date() })
        .where(eq(salesQuantityLock.id, existing.id));
    } else {
      await dbFor(env).insert(salesQuantityLock).values({
        id: crypto.randomUUID(),
        lineId,
        quantity,
        actorId: session.actor.userId,
        at: new Date(),
      });
    }
    if (!existing || existing.quantity !== quantity) {
      await recordFields(env, session.actor, "sales_order_line", lineId, [
        {
          field: "locked_quantity",
          before: existing ? String(existing.quantity) : null,
          after: String(quantity),
        },
      ]);
    }
    const fresh = await loadBundle(env, line.orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${line.orderId} names no order`));
    return json({ order: await viewOf(env, fresh) }, existing ? 200 : 201);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}

export async function orderHistory(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const bundle = await loadBundle(env, orderId);
  if (!bundle) return fail(new SalesError("order_not_found", `${orderId} names no order`));
  const customer = await readCustomer(env, bundle.order.customerId);
  if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) return forbidden();
  const history = await listChanges(env, "sales_order", orderId);
  const lines: { lineId: string; history: unknown[] }[] = [];
  for (const line of bundle.lines) {
    lines.push({ lineId: line.id, history: await listChanges(env, "sales_order_line", line.id) });
  }
  return json({ history, lines }, 200);
}

export async function noteOrderPurchase(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, PURCHASE_ACTION)) return forbidden();
  try {
    const bundle = await loadBundle(env, orderId);
    if (!bundle) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    if (!bundle.order.purchaseNoted) {
      await dbFor(env)
        .update(salesOrder)
        .set({ purchaseNoted: true, updatedAt: new Date() })
        .where(eq(salesOrder.id, bundle.order.id));
      await recordFields(env, session.actor, "sales_order", bundle.order.id, [
        { field: "purchase_noted", before: "false", after: "true" },
      ]);
    }
    const fresh = await loadBundle(env, orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    return json({ order: await viewOf(env, fresh) }, 200);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}

export async function salesOptions(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const customers = (await listCustomers(env))
    .filter((entry) => entry.active)
    .filter((entry) => ownOrder(session.role, session.employeeId, entry.salespersonId))
    .map((entry) => ({ id: entry.id, code: entry.code, name: entry.name }));
  const products = (await listProducts(env))
    .filter((entry) => entry.active)
    .map((entry) => ({
      id: entry.id,
      name: entry.name,
      productGroup: entry.productGroup,
      printType: entry.printType,
    }));
  return json({ customers, products }, 200);
}
