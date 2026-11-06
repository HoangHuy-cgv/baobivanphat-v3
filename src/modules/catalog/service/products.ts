import { and, asc, eq, inArray } from "drizzle-orm";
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
  BomError,
  formatBomQuantity,
  parseBomLines,
  type BomLineRow,
  type BomVersionRow,
} from "../model/bom.ts";
import {
  accessorySteps,
  deriveLanes,
  isDuplicateStockProduct,
  parseProductInput,
  productSavePlan,
  type FieldChange,
  type ProductInput,
  type ProductRow,
  ProductError,
} from "../model/product.ts";
import { material, product, productComponent } from "../schema.ts";
import {
  allowed,
  forbidden,
  json,
  mayOpen,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";

const ENTITY = "product";
const SPEC_ACTION: ActionCode = "create_or_edit_product_spec_or_bom";
const PRICE_ACTION: ActionCode = "set_product_selling_price";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { material, product, productComponent } });
}

type ComponentRow = typeof productComponent.$inferSelect;
type MaterialLookup = Map<string, { code: string; name: string }>;

function bomFailed(error: BomError): Response {
  const status =
    error.code === "bom_version_locked"
      ? 409
      : error.code === "bom_version_not_found"
        ? 404
        : 400;
  return json({ error: error.code }, status);
}

async function materialLookup(env: Env, ids: string[]): Promise<MaterialLookup> {
  if (ids.length === 0) return new Map();
  const rows = await dbFor(env)
    .select({ id: material.id, code: material.code, name: material.name })
    .from(material)
    .where(inArray(material.id, ids))
    .all();
  return new Map(rows.map((row) => [row.id, { code: row.code, name: row.name }]));
}

function toBom(rows: ComponentRow[], materials: MaterialLookup): BomVersionRow[] {
  const versions = new Map<number, { createdAt: Date; lines: BomLineRow[] }>();
  for (const row of rows) {
    const known = materials.get(row.materialId);
    const version = versions.get(row.version) ?? {
      createdAt: row.createdAt,
      lines: [],
    };
    version.lines.push({
      materialId: row.materialId,
      code: known?.code ?? "",
      name: known?.name ?? "",
      quantityMicros: row.quantityMicros,
      quantity: formatBomQuantity(row.quantityMicros),
    });
    versions.set(row.version, version);
  }
  return [...versions.entries()]
    .sort((left, right) => right[0] - left[0])
    .map(([version, value]) => ({
      version,
      createdAt: value.createdAt.toISOString(),
      lines: value.lines.sort((left, right) => left.code.localeCompare(right.code)),
    }));
}

async function bomForProducts(
  env: Env,
  productIds: string[],
): Promise<Map<string, BomVersionRow[]>> {
  if (productIds.length === 0) return new Map();
  const rows = await dbFor(env)
    .select()
    .from(productComponent)
    .where(inArray(productComponent.productId, productIds))
    .all();
  const materials = await materialLookup(env, [
    ...new Set(rows.map((row) => row.materialId)),
  ]);
  const byProduct = new Map<string, ComponentRow[]>();
  for (const row of rows) {
    const list = byProduct.get(row.productId) ?? [];
    list.push(row);
    byProduct.set(row.productId, list);
  }
  return new Map(productIds.map((id) => [id, toBom(byProduct.get(id) ?? [], materials)]));
}

async function bomForProduct(env: Env, productId: string): Promise<BomVersionRow[]> {
  return (await bomForProducts(env, [productId])).get(productId) ?? [];
}

function failed(error: ProductError): Response {
  const status = error.code === "duplicate_stock_product" ? 409 : 400;
  return json({ error: error.code }, status);
}

function inputOf(row: typeof product.$inferSelect): ProductInput {
  return {
    name: row.name,
    productGroup: row.productGroup,
    printType: row.printType,
    pouchStyle: row.pouchStyle,
    sealType: row.sealType,
    closure: row.closure,
    features: row.features,
    handleType: row.handleType,
    cutPitchMm: row.cutPitchMm,
    webWidthMm: row.webWidthMm,
    finishedWidthMm: row.finishedWidthMm,
    lengthMm: row.lengthMm,
    widthMm: row.widthMm,
    thicknessMic: row.thicknessMic,
    bottomGussetMm: row.bottomGussetMm,
    sideGussetMm: row.sideGussetMm,
    sizeClass: row.sizeClass,
    colour: row.colour,
    sellingPrice: row.sellingPrice,
  };
}

function toRow(row: typeof product.$inferSelect, bom: BomVersionRow[]): ProductRow {
  const input = inputOf(row);
  return {
    id: row.id,
    code: row.code,
    ...input,
    lanes: deriveLanes(input),
    accessorySteps: accessorySteps(input),
    bom,
  };
}

function toValues(input: ProductInput) {
  return {
    name: input.name,
    nameKey: nameKey(input.name),
    productGroup: input.productGroup,
    printType: input.printType,
    pouchStyle: input.pouchStyle,
    sealType: input.sealType,
    closure: input.closure,
    features: input.features,
    handleType: input.handleType,
    cutPitchMm: input.cutPitchMm,
    webWidthMm: input.webWidthMm,
    finishedWidthMm: input.finishedWidthMm,
    lengthMm: input.lengthMm,
    widthMm: input.widthMm,
    thicknessMic: input.thicknessMic,
    bottomGussetMm: input.bottomGussetMm,
    sideGussetMm: input.sideGussetMm,
    sizeClass: input.sizeClass,
    colour: input.colour,
    sellingPrice: input.sellingPrice,
  };
}

async function assertNoStockDuplicate(
  env: Env,
  input: ProductInput,
  exceptId: string | null = null,
): Promise<void> {
  if (input.productGroup !== "tui_ngcs") return;
  const rows = await dbFor(env)
    .select({
      id: product.id,
      productGroup: product.productGroup,
      sizeClass: product.sizeClass,
      colour: product.colour,
    })
    .from(product)
    .where(eq(product.productGroup, "tui_ngcs"))
    .all();
  if (isDuplicateStockProduct(rows, input, exceptId)) {
    throw new ProductError(
      "duplicate_stock_product",
      "a stock product already holds this group, size class, and colour",
    );
  }
}

function uniqueRefusal(error: unknown, input: ProductInput): Response | null {
  if (!(error instanceof Error) || !/UNIQUE constraint failed/.test(error.message)) return null;
  if (isNameKeyConflict(error)) return json({ error: "duplicate_name" }, 409);
  if (input.productGroup === "tui_ngcs") {
    return json({ error: "duplicate_stock_product" }, 409);
  }
  return null;
}

function recordFields(
  env: Env,
  actor: Actor,
  productId: string,
  changes: FieldChange[],
): Promise<unknown> {
  return Promise.all(
    changes.map((change) =>
      recordChange(env, actor, {
        entity: ENTITY,
        entityId: productId,
        field: change.field,
        before: change.before,
        after: change.after,
      }),
    ),
  );
}

export async function listProductMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const rows = await dbFor(env).select().from(product).orderBy(asc(product.code));
  const boms = await bomForProducts(env, rows.map((row) => row.id));
  return json(
    { products: rows.map((row) => toRow(row, boms.get(row.id) ?? [])) },
    200,
  );
}

export async function createProductMaster(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, SPEC_ACTION)) return forbidden();
  try {
    const input = parseProductInput(await readJson(request));
    const priceAllowed = allowed(session, PRICE_ACTION);
    const priceRefused = input.sellingPrice !== null && !priceAllowed;
    const toStore: ProductInput = priceAllowed ? input : { ...input, sellingPrice: null };
    await assertNoStockDuplicate(env, toStore);
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "master", prefix: "SP" },
      requestId: `product:${id}`,
    });
    const now = new Date();
    try {
      await dbFor(env).insert(product).values({
        id,
        code: allocated.code,
        ...toValues(toStore),
        createdAt: now,
        updatedAt: now,
      });
    } catch (error) {
      const refusal = uniqueRefusal(error, toStore);
      if (refusal) return refusal;
      throw error;
    }
    const row = await dbFor(env).select().from(product).where(eq(product.id, id)).get();
    return json(
      {
        product: row ? toRow(row, []) : null,
        changed: 0,
        ...(priceRefused ? { priceRefused: true } : {}),
      },
      201,
    );
  } catch (error) {
    if (error instanceof ProductError) return failed(error);
    throw error;
  }
}

export async function updateProductMaster(
  env: Env,
  request: Request,
  productId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const db = dbFor(env);
  const current = await db.select().from(product).where(eq(product.id, productId)).get();
  if (!current) return json({ error: "product_not_found" }, 404);
  try {
    const raw = await readJson(request);
    if (raw === null || typeof raw !== "object") {
      throw new ProductError("invalid_name", "a product save is an object");
    }
    const input = parseProductInput({
      ...inputOf(current),
      ...(raw as Record<string, unknown>),
    });
    const plan = productSavePlan(inputOf(current), input, {
      spec: allowed(session, SPEC_ACTION),
      price: allowed(session, PRICE_ACTION),
    });
    if (plan.specRefused) return forbidden();
    if (plan.changes.length === 0) {
      return json(
        {
          product: toRow(current, await bomForProduct(env, productId)),
          changed: 0,
          ...(plan.priceIgnored ? { priceRefused: true } : {}),
        },
        200,
      );
    }
    await assertNoStockDuplicate(env, input, productId);
    const toStore: ProductInput = plan.priceIgnored
      ? { ...input, sellingPrice: current.sellingPrice }
      : input;
    try {
      await db
        .update(product)
        .set({ ...toValues(toStore), updatedAt: new Date() })
        .where(eq(product.id, productId));
    } catch (error) {
      const refusal = uniqueRefusal(error, toStore);
      if (refusal) return refusal;
      throw error;
    }
    await recordFields(env, session.actor, productId, plan.changes);
    const updated = await db.select().from(product).where(eq(product.id, productId)).get();
    return json(
      {
        product: updated ? toRow(updated, await bomForProduct(env, productId)) : null,
        changed: plan.changes.length,
        ...(plan.priceIgnored ? { priceRefused: true } : {}),
      },
      200,
    );
  } catch (error) {
    if (error instanceof ProductError) return failed(error);
    throw error;
  }
}

async function productOrNull(env: Env, productId: string) {
  return dbFor(env).select().from(product).where(eq(product.id, productId)).get();
}

export async function listProductBom(
  env: Env,
  request: Request,
  productId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const current = await productOrNull(env, productId);
  if (!current) return json({ error: "product_not_found" }, 404);
  return json({ bom: await bomForProduct(env, productId) }, 200);
}

export async function saveProductBom(
  env: Env,
  request: Request,
  productId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, SPEC_ACTION)) return forbidden();
  const db = dbFor(env);
  const current = await productOrNull(env, productId);
  if (!current) return json({ error: "product_not_found" }, 404);
  try {
    const lines = parseBomLines(await readJson(request));
    const known = await db
      .select({ id: material.id })
      .from(material)
      .where(inArray(material.id, lines.map((line) => line.materialId)))
      .all();
    if (known.length !== lines.length) {
      throw new BomError("unknown_material", "a BOM line links a stored material");
    }
    const createdAt = Math.floor(Date.now() / 1000);
    const statements = lines.map((line, index) =>
      env.DB.prepare(
        index === 0
          ? "insert into product_component (id, product_id, version, material_id, quantity_micros, created_at) " +
              "values (?, ?, (select coalesce(max(version), 0) + 1 from product_component where product_id = ?), ?, ?, ?)"
          : "insert into product_component (id, product_id, version, material_id, quantity_micros, created_at) " +
              "values (?, ?, (select max(version) from product_component where product_id = ?), ?, ?, ?)",
      ).bind(
        crypto.randomUUID(),
        productId,
        productId,
        line.materialId,
        line.quantityMicros,
        createdAt,
      ),
    );
    statements.push(
      env.DB.prepare(
        "select max(version) as version from product_component where product_id = ?",
      ).bind(productId),
    );
    const results = await env.DB.batch<{ version?: unknown }>(statements);
    const version = Number(results[results.length - 1]?.results[0]?.version);
    if (!Number.isInteger(version) || version < 1) {
      throw new Error("the BOM version was not allocated");
    }
    const updated = await productOrNull(env, productId);
    return json(
      {
        product: updated
          ? toRow(updated, await bomForProduct(env, productId))
          : null,
        version,
      },
      201,
    );
  } catch (error) {
    if (error instanceof BomError) return bomFailed(error);
    throw error;
  }
}

export async function refuseProductBomVersion(
  env: Env,
  request: Request,
  productId: string,
  rawVersion: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!allowed(session, SPEC_ACTION)) return forbidden();
  const current = await productOrNull(env, productId);
  if (!current) return json({ error: "product_not_found" }, 404);
  const version = Number(rawVersion);
  const stored = Number.isInteger(version)
    ? await dbFor(env)
        .select({ id: productComponent.id })
        .from(productComponent)
        .where(
          and(
            eq(productComponent.productId, productId),
            eq(productComponent.version, version),
          ),
        )
        .limit(1)
        .get()
    : undefined;
  if (!stored) return json({ error: "bom_version_not_found" }, 404);
  return json({ error: "bom_version_locked" }, 409);
}

export async function productHistory(
  env: Env,
  request: Request,
  productId: string,
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (!mayOpen(session.role)) return forbidden();
  const history: ChangeRecord[] = await listChanges(env, ENTITY, productId);
  return json({ history }, 200);
}
