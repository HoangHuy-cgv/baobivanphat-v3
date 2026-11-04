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
import { product } from "../schema.ts";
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
  return drizzle(env.DB, { schema: { product } });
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
    thicknessMm: row.thicknessMm,
    bottomGussetMm: row.bottomGussetMm,
    sideGussetMm: row.sideGussetMm,
    sizeClass: row.sizeClass,
    colour: row.colour,
    sellingPrice: row.sellingPrice,
  };
}

function toRow(row: typeof product.$inferSelect): ProductRow {
  const input = inputOf(row);
  return {
    id: row.id,
    code: row.code,
    ...input,
    lanes: deriveLanes(input),
    accessorySteps: accessorySteps(input),
  };
}

function toValues(input: ProductInput) {
  return {
    name: input.name,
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
    thicknessMm: input.thicknessMm,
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
  return json({ products: rows.map(toRow) }, 200);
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
        product: row ? toRow(row) : null,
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
          product: toRow(current),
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
        product: updated ? toRow(updated) : null,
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
