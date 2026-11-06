import { eq } from "drizzle-orm";

import type { Env } from "../../platform/public.ts";
import { handleAuth } from "../../platform/public.ts";
import { employee, signInAttempt } from "../schema.ts";
import { accessDb, isPhoneLocked } from "./attempt.ts";

function jsonError(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function readCredentials(input: unknown): { phoneNumber: string; password: string } | null {
  if (input === null || typeof input !== "object") return null;
  if (!("phoneNumber" in input) || typeof input.phoneNumber !== "string") return null;
  if (!("password" in input) || typeof input.password !== "string") return null;
  return { phoneNumber: input.phoneNumber, password: input.password };
}

export async function signIn(env: Env, request: Request): Promise<Response> {
  let parsed: unknown = null;
  try {
    parsed = await request.clone().json();
  } catch {
    parsed = null;
  }
  const credentials = readCredentials(parsed);
  if (!credentials) return jsonError(400, "bad_request");
  const { phoneNumber } = credentials;
  const db = accessDb(env);
  if (await isPhoneLocked(env, phoneNumber)) {
    await db.insert(signInAttempt).values({
      phone: phoneNumber,
      employeeId: null,
      outcome: "account_locked",
      attemptedAt: new Date(),
    });
    return jsonError(423, "account_locked");
  }
  const matched = await db
    .select({ id: employee.id, status: employee.status })
    .from(employee)
    .where(eq(employee.phone, phoneNumber))
    .get();
  if (matched && matched.status !== "active") {
    await db.insert(signInAttempt).values({
      phone: phoneNumber,
      employeeId: matched.id,
      outcome: "inactive_refused",
      attemptedAt: new Date(),
    });
    return jsonError(403, "inactive_employee");
  }
  const response = await handleAuth(env, request);
  const employeeId = matched?.id ?? null;
  if (response.status === 200) {
    await db.insert(signInAttempt).values({
      phone: phoneNumber,
      employeeId,
      outcome: "success",
      attemptedAt: new Date(),
    });
    return response;
  }
  await db.insert(signInAttempt).values({
    phone: phoneNumber,
    employeeId,
    outcome: "wrong_password",
    attemptedAt: new Date(),
  });
  return jsonError(401, "wrong_credentials");
}
