import { redirect, type ActionFunctionArgs } from "react-router";

import { readJson, type ChangeRecord } from "../../platform/public.ts";
import {
  decodeActionReply,
  decodeOrderHistory,
  decodeOrderWorkspace,
  type OrderWorkspaceBody,
} from "./sales-decode.ts";
import { salesIntents } from "./sales-intent.ts";

export type SalesActionData = {
  status: number;
  intent?: string;
  orderId: string;
  error?: string;
  code?: string;
  convertedOrderId?: string;
  convertedOrderCode?: string;
  children?: { kind: string; id: string | null; code: string | null }[];
  history?: ChangeRecord[];
  workspace?: OrderWorkspaceBody;
};

async function readHistory(path: string): Promise<ChangeRecord[]> {
  const response = await fetch(path, { credentials: "include" });
  const body = await readJson(response, decodeOrderHistory);
  return body.history;
}

async function readWorkspace(orderId: string): Promise<OrderWorkspaceBody | undefined> {
  const response = await fetch(`/api/sales/orders/${orderId}/workspace`, { credentials: "include" });
  if (!response.ok) return undefined;
  return await readJson(response, decodeOrderWorkspace);
}

export async function salesAction({ request }: ActionFunctionArgs): Promise<SalesActionData | Response> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const id = String(form.get("id") ?? "");
  const orderId = String(form.get("orderId") ?? id);
  const spec = salesIntents[intent];
  if (spec === undefined) return { status: 400, intent, orderId, error: "unknown_intent" };
  const body = spec.body === undefined ? undefined : spec.body(form);
  const response = await fetch(spec.path(id), {
    method: spec.method,
    credentials: "include",
    ...(body === undefined
      ? {}
      : { headers: { "content-type": "application/json" }, body }),
  });
  const payload = await response.json().catch(() => null);
  const result = payload === null ? null : decodeActionReply(payload);
  if (response.status === 401) return redirect("/sign-in");
  if (response.status === 409 && result?.error === "must_change_password") {
    return redirect("/change-password");
  }
  const savedId = result?.order?.id ?? result?.quotation?.id ?? "";
  const effectiveOrderId =
    intent === "convert-quote"
      ? (result?.orderId ?? "")
      : (result?.order?.id ?? orderId);
  const history =
    response.ok && savedId !== "" && spec.historyBase !== undefined
      ? await readHistory(`${spec.historyBase}/${savedId}/history`)
      : undefined;
  const workspace =
    response.ok &&
    effectiveOrderId !== "" &&
    !intent.endsWith("-quote") &&
    intent !== "cancel-draft"
      ? await readWorkspace(effectiveOrderId)
      : undefined;
  return {
    status: response.status,
    intent,
    orderId: effectiveOrderId || orderId,
    ...(result?.error === undefined ? {} : { error: result.error }),
    ...(result?.order?.code !== undefined
      ? { code: result.order.code }
      : result?.quotation?.code !== undefined
        ? { code: result.quotation.code }
        : {}),
    ...(result?.orderId === undefined ? {} : { convertedOrderId: result.orderId }),
    ...(result?.orderCode === undefined ? {} : { convertedOrderCode: result.orderCode }),
    ...(result?.children === undefined ? {} : { children: result.children }),
    ...(history === undefined ? {} : { history }),
    ...(workspace === undefined ? {} : { workspace }),
  };
}
