import {
  can,
  canOpenScreen,
  resolveEmployeeSession,
  type ActionCode,
  type EmployeeSession,
} from "../../access/public.ts";
import { MoneyError } from "../../cash/public.ts";
import { forbiddenResponse, jsonResponse, unauthorizedResponse, type Env } from "../../platform/public.ts";
import { SalesError } from "../../sales/public.ts";
import { SupplyError } from "../../supply/public.ts";
import { InventoryError } from "../model/inventory.ts";

export type InventorySession = EmployeeSession;

export function allowed(session: InventorySession, action: ActionCode): boolean {
  return can(session.role, action) === "allow";
}

type Handler = (session: InventorySession) => Promise<Response>;

export async function withSession(
  env: Env,
  request: Request,
  gate: { screen: boolean; action?: ActionCode },
  handler: Handler,
): Promise<Response> {
  const session = await resolveEmployeeSession(env, request);
  if (!session) return unauthorizedResponse();
  if (gate.screen && !canOpenScreen(session.role, "inventory")) return forbiddenResponse();
  if (gate.action !== undefined && !allowed(session, gate.action)) return forbiddenResponse();
  try {
    return await handler(session);
  } catch (error) {
    if (error instanceof InventoryError) return jsonResponse({ error: error.code }, error.status);
    if (error instanceof SupplyError) return jsonResponse({ error: error.code }, error.status);
    if (error instanceof SalesError) return jsonResponse({ error: error.code }, error.status);
    if (error instanceof MoneyError) return jsonResponse({ error: error.code }, 400);
    throw error;
  }
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed: unknown = await request.json();
    return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export { jsonResponse as json };
