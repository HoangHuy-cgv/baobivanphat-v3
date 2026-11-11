import { listPartners, type CatalogPartner } from "../../catalog/public.ts";
import { listOrderViews } from "../../sales/public.ts";
import type { Env } from "../../platform/public.ts";

export type ReceivableOrder = {
  id: string;
  code: string;
  createdAt: string;
  state: string;
  amountToCollect: number;
  paid: number;
  receivable: number;
};

export type ReceivablePartner = {
  partnerId: string;
  code: string;
  name: string;
  role: "customer" | "supplier" | "both";
  totalBilled: number;
  totalPaid: number;
  receivable: number;
  orders: ReceivableOrder[];
};

export type ReceivableBoard = {
  total: number;
  partners: ReceivablePartner[];
};

function roleOf(partner: CatalogPartner): ReceivablePartner["role"] {
  if (partner.isCustomer && partner.isSupplier) return "both";
  if (partner.isSupplier) return "supplier";
  return "customer";
}

/**
 * Money customers still owe, grouped by partner. A draft order is not a debt yet:
 * the receivable opens when the order reaches `sale` (Chốt đơn).
 */
export async function receivablesByPartner(env: Env): Promise<ReceivableBoard> {
  const [orders, partners] = await Promise.all([listOrderViews(env), listPartners(env)]);
  const byId = new Map(partners.map((partner) => [partner.id, partner]));
  const grouped = new Map<string, ReceivablePartner>();

  for (const order of orders) {
    if (order.state !== "sale") continue;
    if (order.orderReceivable <= 0) continue;
    const partner = byId.get(order.customer.id);
    const entry = grouped.get(order.customer.id) ?? {
      partnerId: order.customer.id,
      code: order.customer.code,
      name: order.customer.name,
      role: partner === undefined ? "customer" : roleOf(partner),
      totalBilled: 0,
      totalPaid: 0,
      receivable: 0,
      orders: [],
    };
    entry.totalBilled += order.amountToCollect;
    entry.totalPaid += order.amountToCollect - order.orderReceivable;
    entry.receivable += order.orderReceivable;
    entry.orders.push({
      id: order.id,
      code: order.code,
      createdAt: order.createdAt,
      state: order.state,
      amountToCollect: order.amountToCollect,
      paid: order.amountToCollect - order.orderReceivable,
      receivable: order.orderReceivable,
    });
    grouped.set(order.customer.id, entry);
  }

  const rows = [...grouped.values()]
    .map((entry) => ({
      ...entry,
      orders: entry.orders.sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    }))
    .sort((left, right) => right.receivable - left.receivable);

  return {
    total: rows.reduce((sum, row) => sum + row.receivable, 0),
    partners: rows,
  };
}
