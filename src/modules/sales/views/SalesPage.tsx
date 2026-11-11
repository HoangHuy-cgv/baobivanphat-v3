import { redirect, useActionData, useLoaderData, useOutletContext } from "react-router";

import { ScreenRefusal, screenIsOpen, type Me } from "../../access/public.ts";
import { readJson } from "../../platform/public.ts";
import type { OrderView } from "../model/order.ts";
import { SalesFrame } from "./SalesFrame.tsx";
import { salesAction, type SalesActionData } from "./sales-action.ts";
import { decodeOptionsBody, decodeOrdersBody, type OptionCustomer, type OptionProduct } from "./sales-decode.ts";
import "./sales.css";

export { salesAction };

export type SalesData =
  | {
      screen: "ok";
      orders: OrderView[];
      customers: OptionCustomer[];
      products: OptionProduct[];
    }
  | { screen: "refused" };

async function loadList(path: string): Promise<Response> {
  const response = await fetch(path, { credentials: "include" });
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return response;
}

export async function salesLoader(): Promise<SalesData> {
  if (!(await screenIsOpen("sales"))) return { screen: "refused" };
  const [orderResponse, optionResponse] = await Promise.all([
    loadList("/api/sales/orders"),
    loadList("/api/sales/options"),
  ]);
  const orderBody = await readJson(orderResponse, decodeOrdersBody);
  const optionBody = await readJson(optionResponse, decodeOptionsBody);
  return {
    screen: "ok",
    orders: orderBody.orders,
    customers: optionBody.customers,
    products: optionBody.products,
  };
}

export default function SalesPage() {
  const data = useLoaderData<typeof salesLoader>();
  const actionData = useActionData<SalesActionData | undefined>();
  const me = useOutletContext<Me>();
  if (data.screen === "refused") return <ScreenRefusal screen="sales" />;
  return (
    <SalesFrame
      orders={data.orders}
      customers={data.customers}
      products={data.products}
      actionData={actionData}
      actions={me?.actions ?? []}
    />
  );
}
