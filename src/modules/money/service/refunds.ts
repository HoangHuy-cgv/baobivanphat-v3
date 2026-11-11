import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { readCustomer } from "../../catalog/public.ts";
import { allocateCode, recordChange, type Env } from "../../platform/public.ts";
import { listOrderViews, loadOrderView } from "../../sales/public.ts";
import type { RefundTarget } from "../model/refund.ts";
import {
  MoneyError,
  initialVoucherState,
  parseAccount,
  parseAccountingUnit,
  parseVoucherAmount,
  type VoucherLineInput,
} from "../model/voucher.ts";
import { cashVoucher, cashVoucherLine } from "../schema.ts";
import { refundedAgainst } from "./refund-credit.ts";
import { forbidden, json, permissionLevel, readJson, sessionFor, unauthorized } from "./session.ts";
import { buildVoucherView, listUnallocatedCustomerReceipts, moneyFail } from "./vouchers.ts";
import { assertBlowingMonthOpen } from "./blowing-close.ts";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { cashVoucher, cashVoucherLine } });
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

type RefundSource = {
  referenceType: "sales_order" | "cash_voucher";
  referenceId: string;
  credit: number;
};

async function resolveTarget(
  env: Env,
  raw: Record<string, unknown>,
  customerId: string,
): Promise<RefundSource> {
  const orderId = typeof raw.orderId === "string" ? raw.orderId.trim() : "";
  const voucherId = typeof raw.voucherId === "string" ? raw.voucherId.trim() : "";

  if (orderId !== "") {
    const order = await loadOrderView(env, orderId);
    if (!order) throw new MoneyError("order_not_found", `${orderId} names no sales order`);
    if (order.customer.id !== customerId) {
      throw new MoneyError("invalid_allocation", `${order.code} does not belong to this customer`);
    }
    const credit = order.refundDue - (await refundedAgainst(env, "sales_order", orderId));
    return { referenceType: "sales_order", referenceId: orderId, credit };
  }

  if (voucherId !== "") {
    const found = await dbFor(env)
      .select()
      .from(cashVoucher)
      .where(eq(cashVoucher.id, voucherId))
      .get();
    if (!found) throw new MoneyError("voucher_not_found", `${voucherId} names no voucher`);
    if (found.kind !== "receive" || found.partnerId !== customerId) {
      throw new MoneyError("invalid_allocation", `${found.code} is not a receipt of this customer`);
    }
    const lines = await dbFor(env)
      .select()
      .from(cashVoucherLine)
      .where(eq(cashVoucherLine.cashVoucherId, found.id))
      .all();
    const allocated = lines.reduce((sum, line) => sum + line.allocatedAmount, 0);
    const refunded = await refundedAgainst(env, "cash_voucher", found.id);
    return {
      referenceType: "cash_voucher",
      referenceId: found.id,
      credit: Math.max(0, found.amount - allocated - refunded),
    };
  }

  throw new MoneyError("refund_target_missing", "a refund names the order or receipt it pays back");
}

export async function listRefundTargets(env: Env, partnerId: string): Promise<RefundTarget[]> {
  const [orders, receipts] = await Promise.all([
    listOrderViews(env),
    listUnallocatedCustomerReceipts(env, partnerId),
  ]);
  const targets: RefundTarget[] = [];
  for (const order of orders) {
    if (order.customer.id !== partnerId || order.state !== "sale" || order.refundDue <= 0) continue;
    const credit = Math.max(
      0,
      order.refundDue - (await refundedAgainst(env, "sales_order", order.id)),
    );
    if (credit > 0) {
      targets.push({
        kind: "order",
        id: order.id,
        code: order.code,
        credit,
        createdAt: order.createdAt,
      });
    }
  }
  for (const receipt of receipts) {
    targets.push({
      kind: "receipt",
      id: receipt.id,
      code: receipt.code,
      credit: receipt.unallocatedAmount,
      createdAt: receipt.createdAt,
    });
  }
  return targets.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function listRefundTargetsRoute(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "create_cash_refund") !== "allow") return forbidden();
  try {
    const partnerId = new URL(request.url).searchParams.get("partnerId")?.trim() ?? "";
    if (partnerId === "") {
      throw new MoneyError("invalid_partner", "a refund target list names its customer");
    }
    return json({ targets: await listRefundTargets(env, partnerId) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

/**
 * `Hoàn khách`: money goes back to a customer who overpaid. It is drafted for the
 * accountant and only the Director may post it.
 */
export async function createCashRefund(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "create_cash_refund") === "deny") return forbidden();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_partner", "a refund names its customer");
    }
    const partnerId = typeof raw.partnerId === "string" ? raw.partnerId.trim() : "";
    if (partnerId === "") throw new MoneyError("invalid_partner", "a refund names its customer");
    const customer = await readCustomer(env, partnerId);
    if (!customer || !customer.active) {
      throw new MoneyError("invalid_partner", `${partnerId} is no active customer`);
    }
    const amount = parseVoucherAmount(raw.amount);
    const account = parseAccount(raw.account);
    const unit = parseAccountingUnit(raw.unit);
    const note = textOrNull(raw.note);
    await assertBlowingMonthOpen(env, unit, now);
    const target = await resolveTarget(env, raw, customer.id);
    if (amount > target.credit) {
      throw new MoneyError(
        "over_refund_exceeds_credit",
        `refunding ${amount} exceeds the ${target.credit} this customer may still be refunded`,
      );
    }

    const state = initialVoucherState(session.role, "customer_refund");
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "PC" },
      requestId: `cash-voucher:${id}`,
    });
    const db = dbFor(env);
    await db.insert(cashVoucher).values({
      id,
      code: allocated.code,
      kind: "pay",
      category: "customer_refund",
      partnerId: customer.id,
      employeeId: null,
      account,
      unit,
      amount,
      state,
      note,
      createdBy: session.employeeId,
      postedBy: state === "posted" ? session.employeeId : null,
      postedAt: state === "posted" ? now : null,
      settlementMonth: null,
      createdAt: now,
      updatedAt: now,
    });
    const line: VoucherLineInput = {
      referenceType: target.referenceType,
      referenceId: target.referenceId,
      allocatedAmount: amount,
    };
    await db.insert(cashVoucherLine).values({
      id: crypto.randomUUID(),
      cashVoucherId: id,
      referenceType: line.referenceType,
      referenceId: line.referenceId,
      allocatedAmount: line.allocatedAmount,
      createdAt: now,
      updatedAt: now,
    });
    await recordChange(env, session.actor, {
      entity: "cash_voucher",
      entityId: id,
      field: "state",
      before: null,
      after: state,
    });
    const stored = await db.select().from(cashVoucher).where(eq(cashVoucher.id, id)).get();
    if (!stored) throw new MoneyError("voucher_not_found", id);
    return json({ voucher: await buildVoucherView(env, stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}
