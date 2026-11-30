import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { allocateCode, type Env } from "../../platform/public.ts";
import { FILM_SALE_VAT_RATE, filmSaleTotals } from "../model/film-sale.ts";
import type {
  FilmPurchaseCreate,
  FilmPurchaseFromSale,
  TueNhiFilmSaleCreate,
} from "../model/film-trade.ts";
import { MoneyError } from "../model/voucher.ts";
import { filmPurchase, tueNhiFilmSale } from "../schema.ts";

export type FilmPurchaseRow = typeof filmPurchase.$inferSelect;
export type TueNhiFilmSaleRow = typeof tueNhiFilmSale.$inferSelect;

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { filmPurchase, tueNhiFilmSale } });
}

export async function createFilmPurchaseRecord(
  env: Env,
  input: FilmPurchaseCreate,
  createdBy: string,
  now: Date,
): Promise<FilmPurchaseRow> {
  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "BM" },
    requestId: `film-purchase:${id}`,
    at: now,
  });
  const totals = filmSaleTotals(input.quantityMicros, input.unitPrice);
  await dbFor(env)
    .insert(filmPurchase)
    .values({
      id,
      code: allocated.code,
      seller: input.seller,
      partnerId: input.partnerId,
      filmSaleId: input.filmSaleId,
      materialId: input.materialId,
      quantityMicros: input.quantityMicros,
      quantityUnit: "kg",
      unit: "blowing_machine",
      unitPrice: input.unitPrice,
      ...totals,
      vatRate: FILM_SALE_VAT_RATE,
      warehouse: "van_phat",
      state: "posted",
      note: input.note,
      createdBy,
      createdAt: now,
      updatedAt: now,
    });
  const stored = await readFilmPurchaseRecord(env, id);
  if (!stored) throw new MoneyError("film_sale_not_found", id);
  return stored;
}

export async function updateFilmPurchaseRecord(
  env: Env,
  id: string,
  input: FilmPurchaseFromSale,
  now: Date,
): Promise<FilmPurchaseRow> {
  const totals = filmSaleTotals(input.quantityMicros, input.unitPrice);
  await dbFor(env)
    .update(filmPurchase)
    .set({
      seller: input.seller,
      partnerId: input.partnerId,
      filmSaleId: input.filmSaleId,
      materialId: input.materialId,
      quantityMicros: input.quantityMicros,
      unitPrice: input.unitPrice,
      ...totals,
      note: input.note,
      state: "posted",
      updatedAt: now,
    })
    .where(eq(filmPurchase.id, id));
  const stored = await readFilmPurchaseRecord(env, id);
  if (!stored) throw new MoneyError("film_sale_not_found", id);
  return stored;
}

export async function cancelFilmPurchaseRecord(
  env: Env,
  id: string,
  now: Date,
): Promise<FilmPurchaseRow> {
  await dbFor(env)
    .update(filmPurchase)
    .set({ state: "cancel", updatedAt: now })
    .where(eq(filmPurchase.id, id));
  const stored = await readFilmPurchaseRecord(env, id);
  if (!stored) throw new MoneyError("film_sale_not_found", id);
  return stored;
}

export async function readFilmPurchaseRecord(env: Env, id: string): Promise<FilmPurchaseRow | null> {
  const row = await dbFor(env).select().from(filmPurchase).where(eq(filmPurchase.id, id)).get();
  return row ?? null;
}

export async function readFilmPurchaseBySale(
  env: Env,
  filmSaleId: string,
): Promise<FilmPurchaseRow | null> {
  const row = await dbFor(env)
    .select()
    .from(filmPurchase)
    .where(eq(filmPurchase.filmSaleId, filmSaleId))
    .get();
  return row ?? null;
}

export async function listFilmPurchaseRecords(env: Env): Promise<FilmPurchaseRow[]> {
  return dbFor(env).select().from(filmPurchase).orderBy(desc(filmPurchase.createdAt)).all();
}

export async function createTueNhiFilmSaleRecord(
  env: Env,
  input: TueNhiFilmSaleCreate,
  createdBy: string,
  now: Date,
): Promise<TueNhiFilmSaleRow> {
  const id = crypto.randomUUID();
  const allocated = await allocateCode(env, {
    request: { kind: "document", prefix: "BM" },
    requestId: `tue-nhi-film-sale:${id}`,
    at: now,
  });
  const totals = filmSaleTotals(input.quantityMicros, input.unitPrice);
  await dbFor(env)
    .insert(tueNhiFilmSale)
    .values({
      id,
      code: allocated.code,
      partnerId: input.partnerId,
      materialId: input.materialId,
      quantityMicros: input.quantityMicros,
      quantityUnit: "kg",
      unitPrice: input.unitPrice,
      ...totals,
      vatRate: FILM_SALE_VAT_RATE,
      state: "posted",
      note: input.note,
      createdBy,
      createdAt: now,
      updatedAt: now,
    });
  const stored = await readTueNhiFilmSaleRecord(env, id);
  if (!stored) throw new MoneyError("film_sale_not_found", id);
  return stored;
}

export async function cancelTueNhiFilmSaleRecord(
  env: Env,
  id: string,
  now: Date,
): Promise<TueNhiFilmSaleRow> {
  await dbFor(env)
    .update(tueNhiFilmSale)
    .set({ state: "cancel", updatedAt: now })
    .where(eq(tueNhiFilmSale.id, id));
  const stored = await readTueNhiFilmSaleRecord(env, id);
  if (!stored) throw new MoneyError("film_sale_not_found", id);
  return stored;
}

export async function readTueNhiFilmSaleRecord(
  env: Env,
  id: string,
): Promise<TueNhiFilmSaleRow | null> {
  const row = await dbFor(env).select().from(tueNhiFilmSale).where(eq(tueNhiFilmSale.id, id)).get();
  return row ?? null;
}

export async function listTueNhiFilmSaleRecords(env: Env): Promise<TueNhiFilmSaleRow[]> {
  return dbFor(env).select().from(tueNhiFilmSale).orderBy(desc(tueNhiFilmSale.createdAt)).all();
}
