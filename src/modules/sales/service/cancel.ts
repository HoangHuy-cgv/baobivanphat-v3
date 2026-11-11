import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { readCustomer } from "../../catalog/public.ts";
import { readPaidAmountsForOrders, unlinkDraftOrderAllocations } from "../../money/public.ts";
import type { Env } from "../../platform/public.ts";
import { salesOrder } from "../schema.ts";
import { newestFirst, SalesError, type LiveChild } from "../model/order.ts";
import { recordFields } from "./order-view.ts";
import { fail, loadBundle, ownOrder, viewOf } from "./orders.ts";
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

const CLOSE_ACTION = "cancel_draft_order" as const;
const CANCEL_ACTION = "cancel_confirmed_order" as const;

type Bundle = NonNullable<Awaited<ReturnType<typeof loadBundle>>>;

type ScopedBundle =
  | { kind: "missing" }
  | { kind: "outside"; bundle: Bundle }
  | { kind: "ok"; bundle: Bundle };

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { salesOrder } });
}

async function scopedBundle(env: Env, session: SalesSession, orderId: string): Promise<ScopedBundle> {
  const bundle = await loadBundle(env, orderId);
  if (!bundle) return { kind: "missing" };
  const customer = await readCustomer(env, bundle.order.customerId);
  if (!ownOrder(session.role, session.employeeId, customer?.salespersonId ?? null)) {
    return { kind: "outside", bundle };
  }
  return { kind: "ok", bundle };
}

export async function liveChildren(env: Env, bundle: Bundle): Promise<LiveChild[]> {
  void env;
  const children: LiveChild[] = [];
  if (bundle.order.purchaseNoted) {
    children.push({ kind: "purchase_order", id: null, code: null, at: Number(bundle.order.updatedAt) });
  }
  return newestFirst(children);
}

export async function cancelDraft(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  if (!allowed(session, CLOSE_ACTION)) return forbidden();
  try {
    const scoped = await scopedBundle(env, session, orderId);
    if (scoped.kind === "missing") return fail(new SalesError("order_not_found", `${orderId} names no order`));
    if (scoped.kind === "outside") return forbidden();
    const bundle = scoped.bundle;
    if (bundle.order.state !== "draft") {
      return fail(new SalesError("invalid_order_state", "only a draft closes this way"));
    }
    const paidMap = await readPaidAmountsForOrders(env, [bundle.order.id]);
    const orderPaid = paidMap.get(bundle.order.id) ?? 0;
    if (orderPaid > 0) {
      return fail(
        new SalesError(
          "amount_below_paid",
          "unlink or cancel posted deposit vouchers before cancelling this draft order",
        ),
      );
    }
    await unlinkDraftOrderAllocations(
      env,
      session.actor,
      bundle.order.id,
      `Hủy đơn hàng nháp ${bundle.order.code}`,
    );
    await dbFor(env)
      .update(salesOrder)
      .set({ state: "cancel", updatedAt: new Date() })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(env, session.actor, "sales_order", bundle.order.id, [
      { field: "state", before: "draft", after: "cancel" },
    ]);
    const fresh = await loadBundle(env, orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    return json({ order: await viewOf(env, fresh) }, 200);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}

export async function cancelConfirmed(env: Env, request: Request, orderId: string): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  if (!allowed(session, CANCEL_ACTION)) return forbidden();
  try {
    const scoped = await scopedBundle(env, session, orderId);
    if (scoped.kind === "missing") return fail(new SalesError("order_not_found", `${orderId} names no order`));
    if (scoped.kind === "outside") return forbidden();
    const bundle = scoped.bundle;
    if (bundle.order.state !== "sale") {
      return fail(new SalesError("invalid_order_state", "only a confirmed order cancels this way"));
    }
    const children = await liveChildren(env, bundle);
    if (children.length > 0) {
      return json({ error: "live_children", children }, 409);
    }
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const reason =
      raw !== null && typeof raw === "object" && typeof raw.reason === "string" && raw.reason.trim() !== ""
        ? raw.reason.trim()
        : null;
    await dbFor(env)
      .update(salesOrder)
      .set({ state: "cancel", updatedAt: new Date() })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(
      env,
      session.actor,
      "sales_order",
      bundle.order.id,
      [{ field: "state", before: "sale", after: "cancel" }],
      reason,
    );
    const fresh = await loadBundle(env, orderId);
    if (!fresh) return fail(new SalesError("order_not_found", `${orderId} names no order`));
    return json({ order: await viewOf(env, fresh) }, 200);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}
