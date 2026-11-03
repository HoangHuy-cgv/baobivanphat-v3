import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { createCredentialUser } from "../../platform/public.ts";
import { type Role } from "../model/roles.ts";import { employee, signInAttempt } from "../schema.ts";

const SEED_PASSWORD = "VanPhat!2026";

const SEED_EMPLOYEES: readonly { code: string; name: string; phone: string; role: Role }[] = [
  { code: "NV-00001", name: "Trần Văn Hùng", phone: "0901000001", role: "warehouse" },
  { code: "NV-00002", name: "Nguyễn Thị Lan", phone: "0901000002", role: "accountant" },
  { code: "NV-00003", name: "Lê Quốc Bảo", phone: "0901000003", role: "director" },
];

export async function seedEmployees(env: Env, _request: Request): Promise<Response> {
  const db = drizzle(env.DB, { schema: { employee, signInAttempt } });
  let created = 0;
  for (const seed of SEED_EMPLOYEES) {
    const existing = await db
      .select({ id: employee.id, name: employee.name })
      .from(employee)
      .where(eq(employee.phone, seed.phone))
      .get();
    if (existing) {
      if (existing.name !== seed.name) {
        await db.update(employee).set({ name: seed.name }).where(eq(employee.id, existing.id));
      }
      continue;
    }
    const { userId } = await createCredentialUser(env, {
      name: seed.name,
      email: `${seed.phone}@baobivanphat.invalid`,
      password: SEED_PASSWORD,
      phone: seed.phone,
    });
    await db.insert(employee).values({
      id: crypto.randomUUID(),
      code: seed.code,
      name: seed.name,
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
