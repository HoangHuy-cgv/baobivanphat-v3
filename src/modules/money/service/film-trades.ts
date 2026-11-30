import { listMaterials, listPartners, partnerLegalName, readPartner } from "../../catalog/public.ts";
import {
  assertBlowingMonthOpen,
  cancelFilmPurchaseRecord,
  cancelTueNhiFilmSaleRecord,
  createFilmPurchaseRecord,
  createTueNhiFilmSaleRecord,
  filmSaleTotals,
  FILM_SALE_VAT_RATE,
  hoChiMinhMonth,
  listFilmPurchaseRecords,
  listTueNhiFilmSaleRecords,
  MoneyError,
  readFilmPurchaseBySale,
  readFilmPurchaseRecord,
  readFilmSaleRecord,
  readTueNhiFilmSaleRecord,
  updateFilmPurchaseRecord,
  type FilmPurchaseFromSale,
  type FilmPurchaseRow,
  type FilmSaleRow,
  type FilmTradeView,
  type TueNhiFilmSaleRow,
} from "../../cash/public.ts";
import { recordChange, textOrNull, type Env } from "../../platform/public.ts";
import {
  appendStockMovements,
  parseMicros,
  parsePrice,
  SupplyError,
  type StockMovement,
} from "../../supply/public.ts";
import { forbidden, json, permissionLevel, readJson, sessionFor, unauthorized } from "./session.ts";
import { moneyFail } from "./vouchers.ts";

const MICROS = 1_000_000;

function quantityOf(micros: number): number {
  return Number(micros) / MICROS;
}

function purchaseView(
  row: FilmPurchaseRow,
  materialName: string,
  partnerName: string | null,
): FilmTradeView {
  return {
    id: row.id,
    kind: "purchase",
    code: row.code,
    seller: row.seller as FilmTradeView["seller"],
    partnerId: row.partnerId,
    partnerName,
    filmSaleId: row.filmSaleId,
    materialId: row.materialId,
    materialName,
    quantity: quantityOf(row.quantityMicros),
    unitPrice: Number(row.unitPrice),
    subtotal: Number(row.subtotal),
    vatRate: FILM_SALE_VAT_RATE,
    vat: Number(row.vatAmount),
    total: Number(row.total),
    state: row.state as FilmTradeView["state"],
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    month: hoChiMinhMonth(row.createdAt),
  };
}

function saleView(
  row: TueNhiFilmSaleRow,
  materialName: string,
  partnerName: string | null,
): FilmTradeView {
  return {
    id: row.id,
    kind: "tue_nhi_sale",
    code: row.code,
    seller: "tue_nhi",
    partnerId: row.partnerId,
    partnerName,
    filmSaleId: null,
    materialId: row.materialId,
    materialName,
    quantity: quantityOf(row.quantityMicros),
    unitPrice: Number(row.unitPrice),
    subtotal: Number(row.subtotal),
    vatRate: FILM_SALE_VAT_RATE,
    vat: Number(row.vatAmount),
    total: Number(row.total),
    state: row.state as FilmTradeView["state"],
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    month: hoChiMinhMonth(row.createdAt),
  };
}

export async function filmPurchaseViews(env: Env): Promise<FilmTradeView[]> {
  const [rows, materials, partners] = await Promise.all([
    listFilmPurchaseRecords(env),
    listMaterials(env),
    listPartners(env),
  ]);
  const materialNames = new Map(materials.map((material) => [material.id, material.name]));
  const partnerNames = new Map(partners.map((partner) => [partner.id, partnerLegalName(partner)]));
  return rows.map((row) =>
    purchaseView(
      row,
      materialNames.get(row.materialId) ?? row.materialId,
      row.partnerId === null ? null : (partnerNames.get(row.partnerId) ?? row.partnerId),
    ),
  );
}

export async function tueNhiFilmSaleViews(env: Env): Promise<FilmTradeView[]> {
  const [rows, materials, partners] = await Promise.all([
    listTueNhiFilmSaleRecords(env),
    listMaterials(env),
    listPartners(env),
  ]);
  const materialNames = new Map(materials.map((material) => [material.id, material.name]));
  const partnerNames = new Map(partners.map((partner) => [partner.id, partnerLegalName(partner)]));
  return rows.map((row) =>
    saleView(
      row,
      materialNames.get(row.materialId) ?? row.materialId,
      partnerNames.get(row.partnerId) ?? row.partnerId,
    ),
  );
}

export async function filmTradeViews(env: Env): Promise<FilmTradeView[]> {
  const trades = [...(await filmPurchaseViews(env)), ...(await tueNhiFilmSaleViews(env))];
  return trades.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

async function assertFilmMaterial(env: Env, materialId: string | null): Promise<string> {
  const materials = await listMaterials(env);
  const material = materials.find((item) => item.id === materialId);
  if (
    materialId === null ||
    material === undefined ||
    !material.active ||
    material.group !== "film" ||
    material.unit !== "kg"
  ) {
    throw new MoneyError("invalid_film_sale", "film trade names an active film material counted in kilograms");
  }
  return materialId;
}

async function assertCustomerPartner(env: Env, partnerId: string | null): Promise<string> {
  if (partnerId === null) throw new MoneyError("invalid_partner", "a film trade partner is required");
  const partner = await readPartner(env, partnerId);
  if (!partner?.active || !partner.isCustomer) {
    throw new MoneyError("invalid_partner", `${partnerId} names no active customer partner`);
  }
  return partnerId;
}

function parseAmounts(raw: Record<string, unknown>): { quantityMicros: number; unitPrice: number } {
  try {
    const quantityMicros = parseMicros(raw.quantity, "kg");
    const unitPrice = parsePrice(raw.unitPrice);
    if (filmSaleTotals(quantityMicros, unitPrice).subtotal <= 0) {
      throw new MoneyError("invalid_film_sale", "film trade subtotal must be above zero");
    }
    return { quantityMicros, unitPrice };
  } catch (error) {
    if (error instanceof SupplyError) {
      throw new MoneyError("invalid_film_sale", "film trade needs positive kilograms and a whole unit price");
    }
    throw error;
  }
}

function projectionInput(sale: FilmSaleRow): FilmPurchaseFromSale {
  return {
    seller: "blowing_machine",
    partnerId: null,
    filmSaleId: sale.id,
    materialId: sale.materialId,
    quantityMicros: sale.quantityMicros,
    unitPrice: sale.unitPrice,
    note: sale.note,
  };
}

function projectionMovements(
  purchaseId: string,
  materialId: string,
  quantityMicros: number,
  move: StockMovement["move"],
): StockMovement {
  return {
    move,
    materialId,
    productId: null,
    warehouse: "van_phat",
    unit: "kg",
    quantityMicros: move === "receipt" ? quantityMicros : -quantityMicros,
    referenceType: "film_purchase",
    referenceId: purchaseId,
    referenceLineId: null,
  };
}

export async function syncFilmPurchaseForSale(
  env: Env,
  sale: FilmSaleRow,
  actorId: string,
  now: Date,
): Promise<void> {
  const existing = await readFilmPurchaseBySale(env, sale.id);
  const wanted = sale.buyer === "van_phat" && sale.state === "posted";

  if (!wanted) {
    if (existing === null || existing.state !== "posted") return;
    await appendStockMovements(
      env,
      actorId,
      [projectionMovements(existing.id, existing.materialId, existing.quantityMicros, "film_purchase_cancel")],
      sale.createdAt,
    );
    await cancelFilmPurchaseRecord(env, existing.id, now);
    return;
  }

  const input = projectionInput(sale);
  if (existing === null) {
    const created = await createFilmPurchaseRecord(env, input, actorId, sale.createdAt);
    await appendStockMovements(
      env,
      actorId,
      [projectionMovements(created.id, created.materialId, created.quantityMicros, "receipt")],
      sale.createdAt,
    );
    return;
  }

  const updated = await updateFilmPurchaseRecord(env, existing.id, { ...input, note: sale.note }, now);
  const movements: StockMovement[] = [];
  if (existing.state === "posted") {
    movements.push(
      projectionMovements(existing.id, existing.materialId, existing.quantityMicros, "film_purchase_cancel"),
    );
  }
  movements.push(projectionMovements(updated.id, updated.materialId, updated.quantityMicros, "receipt"));
  await appendStockMovements(env, actorId, movements, sale.createdAt);
}

export async function createFilmPurchase(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_film_purchase") !== "allow") return forbidden();
  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (raw === null || typeof raw !== "object") {
      throw new MoneyError("invalid_film_sale", "film purchase payload required");
    }
    const seller = raw.seller;
    if (seller === "blowing_machine") {
      const filmSaleId = textOrNull(raw.filmSaleId);
      if (filmSaleId === null) throw new MoneyError("invalid_film_sale", "a machine purchase names its film sale");
      const sale = await readFilmSaleRecord(env, filmSaleId);
      if (sale === null) throw new MoneyError("film_sale_not_found", filmSaleId);
      if (sale.buyer !== "van_phat" || sale.state !== "posted") {
        throw new MoneyError("invalid_film_sale_state", `${sale.code} is not a posted Vạn Phát sale`);
      }
      await assertBlowingMonthOpen(env, "blowing_machine", sale.createdAt);
      const existing = await readFilmPurchaseBySale(env, sale.id);
      if (existing !== null) {
        const view = (await filmPurchaseViews(env)).find((row) => row.id === existing.id);
        if (!view) throw new MoneyError("film_sale_not_found", existing.id);
        return json({ purchase: view }, 200);
      }
      await syncFilmPurchaseForSale(env, sale, session.employeeId, now);
      const stored = await readFilmPurchaseBySale(env, sale.id);
      if (!stored) throw new MoneyError("film_sale_not_found", sale.id);
      const view = (await filmPurchaseViews(env)).find((row) => row.id === stored.id);
      if (!view) throw new MoneyError("film_sale_not_found", stored.id);
      return json({ purchase: view }, 201);
    }
    if (seller !== "tue_nhi") {
      throw new MoneyError("invalid_film_sale", `${String(seller)} is not a film purchase seller`);
    }
    const partnerId = await assertCustomerPartner(env, textOrNull(raw.partnerId));
    const materialId = await assertFilmMaterial(env, textOrNull(raw.materialId));
    const { quantityMicros, unitPrice } = parseAmounts(raw);
    await assertBlowingMonthOpen(env, "blowing_machine", now);
    const stored = await createFilmPurchaseRecord(
      env,
      {
        seller: "tue_nhi",
        partnerId,
        filmSaleId: null,
        materialId,
        quantityMicros,
        unitPrice,
        note: textOrNull(raw.note),
      },
      session.employeeId,
      now,
    );
    await appendStockMovements(
      env,
      session.employeeId,
      [projectionMovements(stored.id, stored.materialId, stored.quantityMicros, "receipt")],
      now,
    );
    const view = (await filmPurchaseViews(env)).find((row) => row.id === stored.id);
    if (!view) throw new MoneyError("film_sale_not_found", stored.id);
    return json({ purchase: view }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function listFilmPurchases(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_film_purchase") !== "allow") return forbidden();
  return json({ purchases: await filmPurchaseViews(env) }, 200);
}

export async function cancelFilmPurchase(
  env: Env,
  request: Request,
  purchaseId: string,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_film_purchase") !== "allow") return forbidden();
  try {
    const current = await readFilmPurchaseRecord(env, purchaseId);
    if (current === null) throw new MoneyError("film_sale_not_found", purchaseId);
    if (current.state !== "posted") {
      throw new MoneyError("invalid_film_sale_state", `${current.code} is not cancellable`);
    }
    await assertBlowingMonthOpen(env, "blowing_machine", current.createdAt);
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const reason = raw !== null && typeof raw === "object" ? textOrNull(raw.reason) : null;
    if (reason === null) throw new MoneyError("missing_reason", "cancelling a film purchase requires a reason");
    await appendStockMovements(
      env,
      session.employeeId,
      [projectionMovements(current.id, current.materialId, current.quantityMicros, "film_purchase_cancel")],
      current.createdAt,
    );
    const stored = await cancelFilmPurchaseRecord(env, current.id, now);
    await recordChange(env, session.actor, {
      entity: "film_purchase",
      entityId: current.id,
      field: "state",
      before: current.state,
      after: stored.state,
      reason,
    });
    const view = (await filmPurchaseViews(env)).find((row) => row.id === stored.id);
    if (!view) throw new MoneyError("film_sale_not_found", stored.id);
    return json({ purchase: view }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function createTueNhiFilmSale(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_tue_nhi_film_sale") !== "allow") return forbidden();
  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (raw === null || typeof raw !== "object") {
      throw new MoneyError("invalid_film_sale", "Tuệ Nhi film sale payload required");
    }
    const partnerId = await assertCustomerPartner(env, textOrNull(raw.partnerId));
    const materialId = await assertFilmMaterial(env, textOrNull(raw.materialId));
    const { quantityMicros, unitPrice } = parseAmounts(raw);
    await assertBlowingMonthOpen(env, "blowing_machine", now);
    const stored = await createTueNhiFilmSaleRecord(
      env,
      { partnerId, materialId, quantityMicros, unitPrice, note: textOrNull(raw.note) },
      session.employeeId,
      now,
    );
    const view = (await tueNhiFilmSaleViews(env)).find((row) => row.id === stored.id);
    if (!view) throw new MoneyError("film_sale_not_found", stored.id);
    return json({ sale: view }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function listTueNhiFilmSales(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_tue_nhi_film_sale") !== "allow") return forbidden();
  return json({ sales: await tueNhiFilmSaleViews(env) }, 200);
}

export async function cancelTueNhiFilmSale(
  env: Env,
  request: Request,
  saleId: string,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_tue_nhi_film_sale") !== "allow") return forbidden();
  try {
    const current = await readTueNhiFilmSaleRecord(env, saleId);
    if (current === null) throw new MoneyError("film_sale_not_found", saleId);
    if (current.state !== "posted") {
      throw new MoneyError("invalid_film_sale_state", `${current.code} is not cancellable`);
    }
    await assertBlowingMonthOpen(env, "blowing_machine", current.createdAt);
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const reason = raw !== null && typeof raw === "object" ? textOrNull(raw.reason) : null;
    if (reason === null) throw new MoneyError("missing_reason", "cancelling a Tuệ Nhi film sale requires a reason");
    const stored = await cancelTueNhiFilmSaleRecord(env, current.id, now);
    await recordChange(env, session.actor, {
      entity: "tue_nhi_film_sale",
      entityId: current.id,
      field: "state",
      before: current.state,
      after: stored.state,
      reason,
    });
    const view = (await tueNhiFilmSaleViews(env)).find((row) => row.id === stored.id);
    if (!view) throw new MoneyError("film_sale_not_found", stored.id);
    return json({ sale: view }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}
