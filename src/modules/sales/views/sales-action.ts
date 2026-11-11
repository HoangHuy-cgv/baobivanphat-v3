import { redirect, type ActionFunctionArgs } from "react-router";

import { readJson, type ChangeRecord } from "../../platform/public.ts";
import { decodeActionReply, decodeOrderHistory } from "./sales-decode.ts";
import { salesIntents } from "./sales-intent.ts";

export type SalesActionData = {
  status: number;
  orderId: string;
  error?: string;
  code?: string;
  children?: { kind: string; id: string | null; code: string | null }[];
  history?: ChangeRecord[];
};

async function readHistory(path: string): Promise<ChangeRecord[]> {
  const response = await fetch(path, { credentials: "include" });
  const body = await readJson(response, decodeOrderHistory);
  return body.history;
}

export async function salesAction({ request }: ActionFunctionArgs): Promise<SalesActionData | Response> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const id = String(form.get("id") ?? "");
  const spec = salesIntents[intent];
  if (spec === undefined) return { status: 400, orderId: id, error: "unknown_intent" };
  const body = spec.body === undefined ? undefined : spec.body(form);
  const response = await fetch(spec.path(id), {
    method: spec.method,
    credentials: "include",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body,
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok && payload === null) {
    throw new Error(`the order action failed with status ${String(response.status)} and no readable body`);
  }
  const result = payload === null ? null : decodeActionReply(payload);
  if (response.status === 401) return redirect("/sign-in");
  if (response.status === 409 && result?.error === "must_change_password") {
    return redirect("/change-password");
  }
  const history =
    response.ok && result?.order && spec.historyBase !== undefined
      ? await readHistory(`${spec.historyBase}/${result.order.id}/history`)
      : undefined;
  return {
    status: response.status,
    orderId: id,
    ...(result?.error === undefined ? {} : { error: result.error }),
    ...(result?.order?.code === undefined ? {} : { code: result.order.code }),
    ...(result?.children === undefined ? {} : { children: result.children }),
    ...(history === undefined ? {} : { history }),
  };
}
