import { eq } from "drizzle-orm";

import { labelFor } from "../../../labels/index.ts";
import { readPaidAmountsForOrders, unlinkDraftOrderAllocations } from "../../cash/public.ts";
import { recordFields, type Env } from "../../platform/public.ts";
import { salesOrder } from "../schema.ts";
import { SalesError } from "../model/order.ts";
import { dbFor, fail, reloadOrder, scopedBundle } from "./orders.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const CLOSE_ACTION = "cancel_draft_order" as const;
const CANCEL_ACTION = "cancel_confirmed_order" as const;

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
      return fail(new SalesError("amount_below_paid", labelFor("error", "amount_below_paid")));
    }
    await unlinkDraftOrderAllocations(
      env,
      session.actor,
      bundle.order.id,
      bundle.order.code,
    );
    await dbFor(env)
      .update(salesOrder)
      .set({ state: "cancel", updatedAt: new Date() })
      .where(eq(salesOrder.id, bundle.order.id));
    await recordFields(env, session.actor, "sales_order", bundle.order.id, [
      { field: "state", before: "draft", after: "cancel" },
    ]);
    return reloadOrder(env, orderId);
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
    const children = bundle.order.liveChildren;
    if (children.length > 0) {
      return json({ error: "live_children", children }, 409);
    }
    const paidMap = await readPaidAmountsForOrders(env, [bundle.order.id]);
    const orderPaid = paidMap.get(bundle.order.id) ?? 0;
    if (orderPaid > 0) {
      return fail(new SalesError("amount_below_paid", labelFor("error", "amount_below_paid")));
    }
    await unlinkDraftOrderAllocations(
      env,
      session.actor,
      bundle.order.id,
      bundle.order.code,
    );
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
    return reloadOrder(env, orderId);
  } catch (error) {
    if (error instanceof SalesError) return fail(error);
    throw error;
  }
}
