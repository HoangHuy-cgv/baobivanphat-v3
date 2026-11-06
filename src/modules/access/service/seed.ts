import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { Env } from "../../platform/public.ts";
import { createCredentialUser, resetCredentialPassword } from "../../platform/public.ts";
import { reserveSeriesValues } from "../../platform/public.ts";
import { type Role } from "../model/roles.ts";import { employee, signInAttempt } from "../schema.ts";

const SEED_PASSWORD = "VanPhat!2026";

const SEED_EMPLOYEES: readonly {
  code: string;
  name: string;
  shortName: string;
  phone: string;
  role: Role;
}[] = [
  { code: "NV-00001", name: "Trần Văn Hùng", shortName: "Hùng", phone: "0901000001", role: "warehouse" },
  { code: "NV-00002", name: "Nguyễn Thị Lan", shortName: "Lan", phone: "0901000002", role: "accountant" },
  { code: "NV-00003", name: "Lê Quốc Bảo", shortName: "Bảo", phone: "0901000003", role: "director" },
  { code: "NV-00004", name: "Đỗ Thị Hồng", shortName: "Hồng", phone: "0901000004", role: "sales" },
  { code: "NV-00005", name: "Vũ Văn Nam", shortName: "Nam", phone: "0901000005", role: "workshop_manager" },
];

export async function seedEmployees(env: Env, _request: Request): Promise<Response> {
  const db = drizzle(env.DB, { schema: { employee, signInAttempt } });
  let created = 0;
  for (const seed of SEED_EMPLOYEES) {
    const existing = await db
      .select({
        id: employee.id,
        userId: employee.userId,
        name: employee.name,
        shortName: employee.shortName,
        mustChangePassword: employee.mustChangePassword,
      })
      .from(employee)
      .where(eq(employee.phone, seed.phone))
      .get();
    if (existing) {
      if (
        existing.name !== seed.name ||
        existing.shortName !== seed.shortName ||
        !existing.mustChangePassword
      ) {
        await resetCredentialPassword(env, {
          userId: existing.userId,
          password: SEED_PASSWORD,
        });
        await db
          .update(employee)
          .set({
            name: seed.name,
            shortName: seed.shortName,
            mustChangePassword: true,
          })
          .where(eq(employee.id, existing.id));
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
      shortName: seed.shortName,
      phone: seed.phone,
      role: seed.role,
      status: "active",
      mustChangePassword: true,
      createdAt: new Date(),
      userId,
    });
    created += 1;
  }
  await db
    .delete(signInAttempt)
    .where(inArray(signInAttempt.phone, SEED_EMPLOYEES.map((seed) => seed.phone)));
  await reserveSeriesValues(env, {
    series: "NV",
    values: SEED_EMPLOYEES.map((_, index) => index + 1),
    requester: "seed:NV",
  });
  return new Response(JSON.stringify({ created }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
