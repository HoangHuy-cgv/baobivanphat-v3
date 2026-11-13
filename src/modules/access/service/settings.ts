import {
  forbiddenResponse,
  jsonResponse,
  parseVatPeriod,
  rateOn,
  readRequestJson,
  readSession,
  readVatPeriods,
  todayInVietnam,
  unauthorizedResponse,
  writeVatPeriod,
  type Env,
} from "../../platform/public.ts";
import { can } from "../model/permissions.ts";
import { parseRoleCode } from "../model/roles.ts";

const READ_ROLE = "select role from employee where user_id = ?";

async function settingsBody(env: Env): Promise<{ vatRate: number; periods: unknown }> {
  const periods = await readVatPeriods(env);
  return { vatRate: rateOn(periods, todayInVietnam()), periods };
}

export async function readSettings(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return unauthorizedResponse();
  return jsonResponse(await settingsBody(env), 200);
}

export async function updateSettings(env: Env, request: Request): Promise<Response> {
  const actor = await readSession(env, request);
  if (!actor) return unauthorizedResponse();
  const row = await env.DB.prepare(READ_ROLE).bind(actor.userId).first<{ role: string }>();
  if (row === null) return unauthorizedResponse();
  if (can(parseRoleCode(row.role), "manage_settings") !== "allow") return forbiddenResponse();
  const parsed = parseVatPeriod(await readRequestJson(request));
  if (parsed === null) return jsonResponse({ error: "invalid_vat_period" }, 400);
  await writeVatPeriod(env, parsed.rate, parsed.effectiveFrom, actor.userId);
  return jsonResponse(await settingsBody(env), 200);
}
