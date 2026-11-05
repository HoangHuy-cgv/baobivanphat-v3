import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { readSession, resetCredentialPassword } from "../../platform/public.ts";
import { employee } from "../schema.ts";
import { readMe } from "./employee.ts";
import { clearPasswordChangeRequired } from "./password.ts";
import { signIn } from "./sign-in.ts";

const DEV_PHONE = "0901000003";

const DEV_PASSWORD = "VanPhat!2026";

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export async function openDevSession(env: Env, request: Request): Promise<Response> {
  if (env.DEV_AUTH_BYPASS !== "1") return json({ error: "not_dev" }, 404);
  if (await readSession(env, request)) return json({ ok: true }, 200);
  const row = await drizzle(env.DB, { schema: { employee } })
    .select({ userId: employee.userId })
    .from(employee)
    .where(eq(employee.phone, DEV_PHONE))
    .get();
  if (!row) return json({ error: "dev_seed_missing" }, 409);
  await resetCredentialPassword(env, { userId: row.userId, password: DEV_PASSWORD });
  await clearPasswordChangeRequired(env, row.userId);
  const origin = new URL(request.url).origin;
  const signed = await signIn(
    env,
    new Request(`${origin}/api/auth/sign-in/phone-number`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ phoneNumber: DEV_PHONE, password: DEV_PASSWORD }),
    }),
  );
  if (!signed.ok) return json({ error: "dev_sign_in_failed" }, 500);
  const cookies = signed.headers
    .getSetCookie()
    .map((value) => value.split(";")[0])
    .join("; ");
  const me = await readMe(env, new Request(`${origin}/api/access/me`, { headers: { cookie: cookies } }));
  const meBody = me.ok ? await me.json() : null;
  const headers = new Headers({ "content-type": "application/json" });
  for (const cookie of signed.headers.getSetCookie()) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify({ ok: true, me: meBody }), { status: 200, headers });
}
