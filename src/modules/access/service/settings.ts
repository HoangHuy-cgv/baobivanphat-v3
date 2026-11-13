import {
  forbiddenResponse,
  jsonResponse,
  parseVatRate,
  readRequestJson,
  readSession,
  readVatRate,
  unauthorizedResponse,
  writeVatRate,
  type Env,
} from "../../platform/public.ts";
import { can } from "../model/permissions.ts";
import { parseRoleCode } from "../model/roles.ts";

const READ_ROLE = "select role from employee where user_id = ?";

export async function readSettings(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return unauthorizedResponse();
  return jsonResponse({ vatRate: await readVatRate(env) }, 200);
}

export async function updateSettings(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return unauthorizedResponse();
  const row = await env.DB.prepare(READ_ROLE).bind(actor.userId).first<{ role: string }>();
  if (row === null) return unauthorizedResponse();
  if (can(parseRoleCode(row.role), "manage_settings") !== "allow") return forbiddenResponse();
  const vatRate = parseVatRate(await readRequestJson(request));
  if (vatRate === null) return jsonResponse({ error: "invalid_vat_rate" }, 400);
  await writeVatRate(env, vatRate, actor.userId);
  return jsonResponse({ vatRate }, 200);
}
