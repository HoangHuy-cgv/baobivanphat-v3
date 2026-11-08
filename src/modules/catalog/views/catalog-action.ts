import { redirect, type ActionFunctionArgs } from "react-router";

import {
  count,
  flag,
  listOf,
  maybe,
  nullable,
  obj,
  oneOf,
  readJson,
  text,
  type ChangeRecord,
} from "../../platform/public.ts";
import { PARTNER_STATUSES, type PartnerRow } from "../model/partner.ts";
import type { CatalogIntentTable } from "./catalog-intent.ts";
import { employeeIntents } from "./employee/intents.ts";
import { materialIntents } from "./material/intents.ts";
import { partnerIntents } from "./partner/intents.ts";
import { printToolIntents } from "./print-tool/intents.ts";
import { productIntents } from "./product/intents.ts";

export type CatalogActionData = {
  status: number;
  error?: string;
  code?: string;
  partnerStatus?: PartnerRow["status"];
  priceRefused?: boolean;
  history?: ChangeRecord[];
  unlock?: "done" | "not_locked";
};

type ActionReply = {
  error?: string;
  unlocked?: boolean;
  priceRefused?: boolean;
  partner?: { id: string; code: string; status: PartnerRow["status"] } | null;
  material?: { id: string; code: string } | null;
  product?: { id: string; code: string } | null;
  printTool?: { id: string; code: string } | null;
  employee?: { id: string; code: string } | null;
};

const decodeSavedRef = obj<{ id: string; code: string }>({
  id: text,
  code: text,
});

const decodePartnerRef = obj<{ id: string; code: string; status: PartnerRow["status"] }>({
  id: text,
  code: text,
  status: oneOf(PARTNER_STATUSES),
});

const decodeActionReply = obj<ActionReply>({
  error: maybe(text),
  unlocked: maybe(flag),
  priceRefused: maybe(flag),
  partner: maybe(nullable(decodePartnerRef)),
  material: maybe(nullable(decodeSavedRef)),
  product: maybe(nullable(decodeSavedRef)),
  printTool: maybe(nullable(decodeSavedRef)),
  employee: maybe(nullable(decodeSavedRef)),
});

const decodeChangeRecord = obj<ChangeRecord>({
  actorId: text,
  actorName: nullable(text),
  field: text,
  before: nullable(text),
  after: nullable(text),
  at: count,
});

const decodeHistoryBody = obj<{ history: ChangeRecord[] }>({
  history: listOf(decodeChangeRecord),
});

const INTENTS: CatalogIntentTable = {
  ...partnerIntents,
  ...materialIntents,
  ...productIntents,
  ...printToolIntents,
  ...employeeIntents,
};

async function readHistory(path: string): Promise<ChangeRecord[]> {
  const response = await fetch(path, { credentials: "include" });
  const body = await readJson(response, decodeHistoryBody);
  return body.history;
}

export function createSucceeded(
  openedOn: CatalogActionData | undefined,
  actionData: CatalogActionData | undefined,
): boolean {
  if (actionData === undefined || actionData === openedOn) return false;
  return actionData.status >= 200 && actionData.status < 300;
}

export async function catalogAction({
  request,
}: ActionFunctionArgs): Promise<CatalogActionData | Response> {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const id = String(form.get("id") ?? "");
  const spec = INTENTS[intent];
  if (spec === undefined) return { status: 400, error: "unknown_intent" };
  const body = spec.body === undefined ? undefined : spec.body(form);
  const response = await fetch(spec.path(id), {
    method: spec.method,
    credentials: "include",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body,
  });
  const payload: unknown = await response.json().catch(() => null);
  const result = payload === null ? null : decodeActionReply(payload);
  if (response.status === 401) return redirect("/sign-in");
  if (response.status === 409 && result?.error === "must_change_password") {
    return redirect("/change-password");
  }
  const saved =
    result?.partner ?? result?.material ?? result?.product ?? result?.printTool ?? result?.employee;
  const savedId = saved?.id ?? id;
  const history =
    response.ok && savedId !== "" && spec.historyBase !== undefined
      ? await readHistory(`${spec.historyBase}/${savedId}/history`)
      : undefined;
  const unlock =
    intent === "unlock" && response.ok
      ? result?.unlocked === true
        ? "done"
        : "not_locked"
      : undefined;
  return {
    status: response.status,
    ...(result?.error === undefined ? {} : { error: result.error }),
    code: saved?.code,
    ...(result?.partner === undefined || result.partner === null
      ? {}
      : { partnerStatus: result.partner.status }),
    ...(result?.priceRefused === true ? { priceRefused: true } : {}),
    history,
    unlock,
  };
}
