import { asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import type { ActionCode } from "../../access/public.ts";
import {
  allocateCode,
  listChanges,
  recordChange,
  type Actor,
  type ChangeRecord,
  type Env,
} from "../../platform/public.ts";
import { isNameKeyConflict, nameKey } from "../model/name.ts";
import {
  MaterialError,
  materialChanges,
  parseMaterialInput,
  type MaterialInput,
  type MaterialRow,
} from "../model/material.ts";
import { material } from "../schema.ts";
import {
  allowed,
  forbidden,
  json,
  mayManageCatalog,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const ENTITY = "material";
const CREATE_ACTION: ActionCode = "create_or_edit_partner_supplier_role_or_material";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { material } });
}

function toRow(row: typeof material.$inferSelect): MaterialRow {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    group: row.materialGroup,
    spec: row.materialSpec,
    unit: row.materialUnit,
  };
}

function inputOf(row: typeof material.$inferSelect): MaterialInput {
  return {
    name: row.name,
    group: row.materialGroup,
    spec: row.materialSpec,
    unit: row.materialUnit,
  };
}

function recordFields(
  env: Env,
  actor: Actor,
  materialId: string,
  changes: ReturnType<typeof materialChanges>,
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity: ENTITY,
        entityId: materialId,
        field: change.field,
        before: change.before,
        after: change.after,
      }),
    ),
  );
}

export async function listMaterialMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayManageCatalog(session.role)) return forbidden();
  const rows = await dbFor(env).select().from(material).orderBy(asc(material.code));
  return json({ materials: rows.map(toRow) }, 200);
}

export async function createMaterialMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, CREATE_ACTION)) return forbidden();
  try {
    const input = parseMaterialInput(await readJson(request));
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "NVL" },
      requestId: `material:${id}`,
    });
    const now = new Date();
    await dbFor(env).insert(material).values({
      id,
      code: allocated.code,
      name: input.name,
      nameKey: nameKey(input.name),
      materialGroup: input.group ?? null,
      materialSpec: input.spec ?? null,
      materialUnit: input.unit ?? null,
      createdAt: now,
      updatedAt: now,
    });
    const row = await dbFor(env).select().from(material).where(eq(material.id, id)).get();
    return json({ material: row ? toRow(row) : null }, 201);
  } catch (error) {
    if (error instanceof MaterialError) return json({ error: error.code }, 400);
    if (isNameKeyConflict(error)) return json({ error: "duplicate_name" }, 409);
    throw error;
  }
}

export async function updateMaterialMaster(
  env: Env,
  request: Request,
  materialId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, CREATE_ACTION)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(material).where(eq(material.id, materialId)).get();
  if (!current) return json({ error: "material_not_found" }, 404);
  try {
    const input = parseMaterialInput(await readJson(request));
    const changes = materialChanges(inputOf(current), input);
    if (changes.length === 0) return json({ material: toRow(current), changed: 0 }, 200);
    await db
      .update(material)
      .set({
        name: input.name,
        nameKey: nameKey(input.name),
        materialGroup: input.group ?? null,
        materialSpec: input.spec ?? null,
        materialUnit: input.unit ?? null,
        updatedAt: new Date(),
      })
      .where(eq(material.id, materialId));
    await recordFields(env, session.actor, materialId, changes);
    const updated = await db.select().from(material).where(eq(material.id, materialId)).get();
    return json({ material: updated ? toRow(updated) : null, changed: changes.length }, 200);
  } catch (error) {
    if (error instanceof MaterialError) return json({ error: error.code }, 400);
    if (isNameKeyConflict(error)) return json({ error: "duplicate_name" }, 409);
    throw error;
  }
}

export async function materialHistory(
  env: Env,
  request: Request,
  materialId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayManageCatalog(session.role)) return forbidden();
  const history: ChangeRecord[] = await listChanges(env, ENTITY, materialId);
  return json({ history }, 200);
}

export async function deactivateMaterialMaster(
  env: Env,
  request: Request,
  materialId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, "deactivate_material")) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(material).where(eq(material.id, materialId)).get();
  if (!current) return json({ error: "material_not_found" }, 404);
  if (current.status === "inactive") return json({ material: toRow(current), changed: 0 }, 200);
  await db
    .update(material)
    .set({ status: "inactive", updatedAt: new Date() })
    .where(eq(material.id, materialId));
  await recordChange(env, session.actor, {
    entity: ENTITY,
    entityId: materialId,
    field: "status",
    before: current.status,
    after: "inactive",
  });
  const updated = await db.select().from(material).where(eq(material.id, materialId)).get();
  return json({ material: updated ? toRow(updated) : null, changed: 1 }, 200);
}
