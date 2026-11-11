import { redirect, useActionData, useLoaderData } from "react-router";

import { readScreenMe, ScreenRefusal } from "../../access/public.ts";
import { readJson } from "../../platform/public.ts";
import type { QuotationView } from "../model/quotation.ts";
import { QuotationFrame } from "./QuotationFrame.tsx";
import { salesAction, type SalesActionData } from "./sales-action.ts";
import {
  decodeOptionsBody,
  decodeQuotationsBody,
  type OptionCustomer,
  type OptionProduct,
} from "./sales-decode.ts";

export { salesAction as quotationAction };

export type QuotationData =
  | { allowed: false }
  | {
      allowed: true;
      actions: string[];
      quotations: QuotationView[];
      customers: OptionCustomer[];
      products: OptionProduct[];
    };

export async function quotationLoader(): Promise<QuotationData | Response> {
  const me = await readScreenMe("quotations");
  if (me === null) return { allowed: false };
  const [quotesResponse, optionsResponse] = await Promise.all([
    fetch("/api/sales/quotations", { credentials: "include" }),
    fetch("/api/sales/options", { credentials: "include" }),
  ]);
  if (quotesResponse.status === 401 || optionsResponse.status === 401) {
    return redirect("/sign-in");
  }
  if (quotesResponse.status === 403 || optionsResponse.status === 403) {
    return { allowed: false };
  }
  const [quotesBody, optionsBody] = await Promise.all([
    readJson(quotesResponse, decodeQuotationsBody),
    readJson(optionsResponse, decodeOptionsBody),
  ]);
  return {
    allowed: true,
    actions: me.actions,
    quotations: quotesBody.quotations,
    customers: optionsBody.customers,
    products: optionsBody.products,
  };
}

export default function QuotationPage() {
  const data = useLoaderData() as QuotationData;
  const actionData = useActionData() as SalesActionData | undefined;
  if (!data.allowed) return <ScreenRefusal screen="quotations" />;
  return (
    <QuotationFrame
      quotations={data.quotations}
      customers={data.customers}
      products={data.products}
      actionData={actionData}
      actions={data.actions}
    />
  );
}
