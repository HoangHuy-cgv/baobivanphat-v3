import { redirect, useActionData, useLoaderData, type LoaderFunctionArgs } from "react-router";

import { readScreenMe, ScreenRefusal, type Role } from "../../access/public.ts";
import { readJson, type ChangeRecord } from "../../platform/public.ts";
import type { OrderView } from "../model/order.ts";
import { SalesFrame } from "./SalesFrame.tsx";
import { salesAction, type SalesActionData } from "./sales-action.ts";
import {
  decodeOptionsBody,
  decodeOrderHistory,
  decodeOrdersBody,
  decodeOrderWorkspace,
  type OptionCustomer,
  type OptionProduct,
  type OrderWorkspaceBody,
} from "./sales-decode.ts";

export { salesAction };

export type SalesData =
  | { allowed: false }
  | {
      allowed: true;
      role: Role;
      actions: string[];
      orders: OrderView[];
      customers: OptionCustomer[];
      products: OptionProduct[];
      initialOrderId: string | null;
      initialWorkspace: OrderWorkspaceBody | null;
      initialHistory: ChangeRecord[] | null;
    };

export async function salesLoader({ request }: LoaderFunctionArgs): Promise<SalesData | Response> {
  const me = await readScreenMe("sales");
  if (me === null) return { allowed: false };
  const [ordersResponse, optionsResponse] = await Promise.all([
    fetch("/api/sales/orders", { credentials: "include" }),
    fetch("/api/sales/options", { credentials: "include" }),
  ]);
  if (ordersResponse.status === 401 || optionsResponse.status === 401) {
    return redirect("/sign-in");
  }
  if (ordersResponse.status === 403 || optionsResponse.status === 403) {
    return { allowed: false };
  }
  const [ordersBody, optionsBody] = await Promise.all([
    readJson(ordersResponse, decodeOrdersBody),
    readJson(optionsResponse, decodeOptionsBody),
  ]);

  const requestedOrderId = new URL(request.url).searchParams.get("open");
  const matchedOrder =
    requestedOrderId !== null
      ? ordersBody.orders.find((entry) => entry.id === requestedOrderId) ?? null
      : null;

  let initialWorkspace: OrderWorkspaceBody | null = null;
  let initialHistory: ChangeRecord[] | null = null;
  if (matchedOrder !== null) {
    const [wsRes, histRes] = await Promise.all([
      fetch(`/api/sales/orders/${matchedOrder.id}/workspace`, { credentials: "include" }),
      fetch(`/api/sales/orders/${matchedOrder.id}/history`, { credentials: "include" }),
    ]);
    if (wsRes.ok) initialWorkspace = await readJson(wsRes, decodeOrderWorkspace);
    if (histRes.ok) initialHistory = (await readJson(histRes, decodeOrderHistory)).history;
  }

  return {
    allowed: true,
    role: me.employee.role,
    actions: me.actions,
    orders: ordersBody.orders,
    customers: optionsBody.customers,
    products: optionsBody.products,
    initialOrderId: matchedOrder?.id ?? null,
    initialWorkspace,
    initialHistory,
  };
}

export default function SalesPage() {
  const data = useLoaderData() as SalesData;
  const actionData = useActionData() as SalesActionData | undefined;
  if (!data.allowed) return <ScreenRefusal screen="sales" />;
  return (
    <SalesFrame
      orders={data.orders}
      customers={data.customers}
      products={data.products}
      actionData={actionData}
      actions={data.actions}
      role={data.role}
      initialOrderId={data.initialOrderId}
      initialWorkspace={data.initialWorkspace}
      initialHistory={data.initialHistory}
    />
  );
}
