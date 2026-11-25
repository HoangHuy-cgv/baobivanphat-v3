import { ictDaysSince, type ReceivablePartner } from "../../cash/public.ts";
import { listPartners, type CatalogPartner } from "../../catalog/public.ts";
import { listOrderViews, orderSummary, type OrderView } from "../../sales/public.ts";
import type { Env } from "../../platform/public.ts";

type ReceivableBoard = {
  total: number;
  partners: ReceivablePartner[];
};

function roleOf(partner: CatalogPartner): ReceivablePartner["role"] {
  if (partner.isCustomer && partner.isSupplier) return "both";
  if (partner.isSupplier) return "supplier";
  return "customer";
}

export function groupReceivables(
  orders: readonly OrderView[],
  partners: readonly CatalogPartner[],
  today: Date,
): ReceivableBoard {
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
      paymentMode: partner?.paymentMode ?? order.paymentMode,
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
      daysOwed: ictDaysSince(order.createdAt, today),
      state: order.state,
      summary: orderSummary(order),
      invoiced: order.invoiced,
      delivered: order.full,
      amountToCollect: order.amountToCollect,
      paid: order.amountToCollect - order.orderReceivable,
      receivable: order.orderReceivable,
    });
    grouped.set(order.customer.id, entry);
  }

  const rows = [...grouped.values()]
    .map((entry) => ({
      ...entry,
      orders: entry.orders.sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
    }))
    .sort((left, right) => right.receivable - left.receivable);

  return {
    total: rows.reduce((sum, row) => sum + row.receivable, 0),
    partners: rows,
  };
}

export async function receivablesByPartner(env: Env): Promise<ReceivableBoard> {
  const [orders, partners] = await Promise.all([listOrderViews(env), listPartners(env)]);
  return groupReceivables(orders, partners, new Date());
}
