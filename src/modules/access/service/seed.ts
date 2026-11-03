import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { createCredentialUser } from "../../platform/public.ts";
import { ROLE_LABEL, type Role } from "../model/roles.ts";
import { employee, signInAttempt } from "../schema.ts";

const SEED_PASSWORD = "VanPhat!2026";

const SEED_EMPLOYEES: readonly { code: string; phone: string; role: Role }[] = [
  { code: "NV-00001", phone: "0901000001", role: "warehouse" },
  { code: "NV-00002", phone: "0901000002", role: "accountant" },
];

export async function seedEmployees(env: Env, _request: Request): Promise<Response> {
  const db = drizzle(env.DB, { schema: { employee, signInAttempt } });
  let created = 0;
  for (const seed of SEED_EMPLOYEES) {
    const existing = await db
      .select({ id: employee.id })
      .from(employee)
      .where(eq(employee.phone, seed.phone))
      .get();
    if (existing) continue;
    const name = ROLE_LABEL[seed.role];
    const { userId } = await createCredentialUser(env, {
      name,
      email: `${seed.phone}@baobivanphat.invalid`,
      password: SEED_PASSWORD,
      phone: seed.phone,
    });
    await db.insert(employee).values({
      id: crypto.randomUUID(),
      code: seed.code,
      name,
      phone: seed.phone,
      role: seed.role,
      status: "active",
      createdAt: new Date(),
      userId,
    });
    created += 1;
  }
  await db
    .delete(signInAttempt)
    .where(inArray(signInAttempt.phone, SEED_EMPLOYEES.map((seed) => seed.phone)));
  return new Response(JSON.stringify({ created }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
