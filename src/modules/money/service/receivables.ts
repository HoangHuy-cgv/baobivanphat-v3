import { ictDaysSince, type ReceivablePartner } from "../../cash/public.ts";
import {
  listFilmSaleAllocations,
  listFilmSaleRecords,
  postedFilmSalePaid,
  type BlowingReceivablePartner,
} from "../../cash/public.ts";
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

export async function blowingReceivablesByPartner(
  env: Env,
): Promise<{ total: number; partners: BlowingReceivablePartner[] }> {
  const [sales, partners, allocations] = await Promise.all([
    listFilmSaleRecords(env),
    listPartners(env),
    listFilmSaleAllocations(env),
  ]);
  const paid = postedFilmSalePaid(allocations);
  const byId = new Map(partners.map((partner) => [partner.id, partner]));
  const today = new Date();
  const grouped = new Map<string, BlowingReceivablePartner>();
  for (const sale of sales) {
    if (sale.state !== "posted" || sale.partnerId === null) continue;
    const partner = byId.get(sale.partnerId);
    if (partner?.paymentMode !== "credit") continue;
    const key = `${sale.partnerId}:${sale.buyer}`;
    const entry = grouped.get(key) ?? {
      partnerId: sale.partnerId,
      code: partner?.code ?? "",
      name: partner?.name ?? "",
      role: partner === undefined ? "customer" : roleOf(partner),
      paymentMode: partner?.paymentMode ?? "credit",
      channel: sale.buyer as BlowingReceivablePartner["channel"],
      totalBilled: 0,
      totalPaid: 0,
      receivable: 0,
      sales: [],
    };
    const billed = Number(sale.total);
    const settled = paid.get(sale.id) ?? 0;
    const left = billed - settled;
    if (left <= 0) continue;
    entry.totalBilled += billed;
    entry.totalPaid += settled;
    entry.receivable += left;
    entry.sales.push({
      id: sale.id,
      code: sale.code,
      createdAt: sale.createdAt.toISOString(),
      daysOwed: ictDaysSince(sale.createdAt.toISOString(), today),
      state: sale.state,
      quantity: Number(sale.quantityMicros) / 1_000_000,
      amountToCollect: billed,
      paid: settled,
      receivable: left,
    });
    grouped.set(key, entry);
  }
  const rows = [...grouped.values()]
    .map((entry) => ({
      ...entry,
      sales: entry.sales.sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
    }))
    .sort((left, right) => right.receivable - left.receivable);
  return { total: rows.reduce((sum, row) => sum + row.receivable, 0), partners: rows };
}
