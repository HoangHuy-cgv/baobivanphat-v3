import type { Env } from "../../platform/public.ts";
import type { PrintType, ProductGroup, Route } from "../model/order.ts";

export type CatalogPartner = {
  id: string;
  code: string;
  name: string;
  paymentMode: "prepaid" | "postpaid";
  salespersonId: string | null;
  active: boolean;
};

export type CatalogProduct = {
  id: string;
  code: string;
  name: string;
  productGroup: ProductGroup;
  printType: PrintType;
  sellingPrice: number | null;
  bomVersion: number | null;
  specJson: string;
  active: boolean;
};

type PartnerRow = {
  id: string;
  code: string;
  name: string;
  is_customer: number;
  customer_payment_mode: string | null;
  salesperson_id: string | null;
  status: string;
};

type ProductRow = {
  id: string;
  code: string;
  name: string;
  product_group: string;
  print_type: string;
  pouch_style: string | null;
  seal_type: string | null;
  closure: string | null;
  features: string;
  handle_type: string;
  cut_pitch_mm: number | null;
  web_width_mm: number | null;
  finished_width_mm: number | null;
  length_mm: number | null;
  width_mm: number | null;
  thickness_mic: number | null;
  bottom_gusset_mm: number | null;
  side_gusset_mm: number | null;
  size_class: string | null;
  colour: string | null;
  selling_price: number | null;
  status: string | null;
};

const PARTNER_COLUMNS =
  "id, code, name, is_customer, customer_payment_mode, salesperson_id, status";

const PRODUCT_COLUMNS =
  "id, code, name, product_group, print_type, pouch_style, seal_type, closure, " +
  "features, handle_type, cut_pitch_mm, web_width_mm, finished_width_mm, length_mm, " +
  "width_mm, thickness_mic, bottom_gusset_mm, side_gusset_mm, size_class, colour, " +
  "selling_price, status";

function toPartner(row: PartnerRow): CatalogPartner {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    paymentMode: row.customer_payment_mode === "postpaid" ? "postpaid" : "prepaid",
    salespersonId: row.salesperson_id,
    active: row.status === "active" && row.is_customer === 1,
  };
}

function toProduct(row: ProductRow, versions: Map<string, number>): CatalogProduct {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    productGroup: row.product_group as ProductGroup,
    printType: row.print_type as PrintType,
    sellingPrice: row.selling_price,
    bomVersion: versions.get(row.id) ?? null,
    specJson: JSON.stringify({
      productGroup: row.product_group,
      printType: row.print_type,
      pouchStyle: row.pouch_style,
      sealType: row.seal_type,
      closure: row.closure,
      features: JSON.parse(row.features) as unknown,
      handleType: row.handle_type,
      cutPitchMm: row.cut_pitch_mm,
      webWidthMm: row.web_width_mm,
      finishedWidthMm: row.finished_width_mm,
      lengthMm: row.length_mm,
      widthMm: row.width_mm,
      thicknessMic: row.thickness_mic,
      bottomGussetMm: row.bottom_gusset_mm,
      sideGussetMm: row.side_gusset_mm,
      sizeClass: row.size_class,
      colour: row.colour,
    }),
    active: (row.status ?? "active") === "active",
  };
}

async function bomVersions(env: Env, productIds: string[]): Promise<Map<string, number>> {
  const versions = new Map<string, number>();
  if (productIds.length === 0) return versions;
  const marks = productIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select product_id, max(version) as version from product_component where product_id in (${marks}) group by product_id`,
  )
    .bind(...productIds)
    .all<{ product_id: string; version: number }>();
  for (const row of result.results ?? []) versions.set(row.product_id, Number(row.version));
  return versions;
}

export async function readCustomer(env: Env, customerId: string): Promise<CatalogPartner | null> {
  const row = await env.DB.prepare(`select ${PARTNER_COLUMNS} from partner where id = ?`)
    .bind(customerId)
    .first<PartnerRow>();
  if (!row || row.is_customer !== 1) return null;
  return toPartner(row);
}

export async function listCustomers(env: Env): Promise<CatalogPartner[]> {
  const result = await env.DB.prepare(
    `select ${PARTNER_COLUMNS} from partner where is_customer = 1 order by code`,
  ).all<PartnerRow>();
  return (result.results ?? []).map(toPartner);
}

export async function readProduct(env: Env, productId: string): Promise<CatalogProduct | null> {
  const row = await env.DB.prepare(`select ${PRODUCT_COLUMNS} from product where id = ?`)
    .bind(productId)
    .first<ProductRow>();
  if (!row) return null;
  return toProduct(row, await bomVersions(env, [row.id]));
}

export async function readProducts(env: Env, productIds: string[]): Promise<Map<string, CatalogProduct>> {
  const found = new Map<string, CatalogProduct>();
  if (productIds.length === 0) return found;
  const marks = productIds.map(() => "?").join(",");
  const result = await env.DB.prepare(`select ${PRODUCT_COLUMNS} from product where id in (${marks})`)
    .bind(...productIds)
    .all<ProductRow>();
  const rows = result.results ?? [];
  const versions = await bomVersions(env, rows.map((row) => row.id));
  for (const row of rows) found.set(row.id, toProduct(row, versions));
  return found;
}

export async function listProducts(env: Env): Promise<CatalogProduct[]> {
  const result = await env.DB.prepare(`select ${PRODUCT_COLUMNS} from product order by code`).all<ProductRow>();
  const rows = result.results ?? [];
  const versions = await bomVersions(env, rows.map((row) => row.id));
  return rows.map((row) => toProduct(row, versions));
}

export function routeOf(product: CatalogProduct, route: Route | null): Route | null {
  return product.productGroup === "laminated_pouch" ? route : null;
}
