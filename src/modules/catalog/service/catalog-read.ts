import { count, listOf, nullable, obj, oneOf, text } from "../../platform/public.ts";
import type { Env } from "../../platform/public.ts";

import type { MaterialGroup, MaterialUnit } from "../model/material.ts";
import { MATERIAL_GROUPS, MATERIAL_UNITS } from "../model/material.ts";
import type { PaymentMode, SupplierKind } from "../model/partner.ts";
import { PARTNER_STATUSES, PAYMENT_MODES, SUPPLIER_KINDS } from "../model/partner.ts";
import type {
  Closure,
  Colour,
  Feature,
  HandleType,
  PrintType,
  ProductGroup,
  ProductSpec,
  PouchStyle,
  SealType,
  SizeClass,
} from "../model/product.ts";
import {
  CLOSURES,
  COLOURS,
  FEATURES,
  HANDLE_TYPES,
  POUCH_STYLES,
  PRINT_TYPES,
  PRODUCT_GROUPS,
  SEAL_TYPES,
  SIZE_CLASSES,
} from "../model/product.ts";

export type CatalogPartner = {
  id: string;
  code: string;
  name: string;
  fullName: string | null;
  paymentMode: PaymentMode;
  salespersonId: string | null;
  brands: string[];
  isCustomer: boolean;
  isSupplier: boolean;
  supplierKind: SupplierKind | null;
  supplierPaymentMode: PaymentMode | null;
  active: boolean;
};

export type CatalogProduct = {
  id: string;
  code: string;
  name: string;
  productGroup: ProductGroup;
  printType: PrintType;
  sellingPrice: number | null;
  silkPrintPrice: number | null;
  customerId: string | null;
  pendingPlateFee: number;
  minStock: number | null;
  hasBom: boolean;
  hasTag: boolean;
  spec: ProductSpec;
  active: boolean;
};

type PartnerRow = {
  id: string;
  code: string;
  name: string;
  full_name: string | null;
  is_customer: number;
  is_supplier: number;
  customer_payment_mode: PaymentMode | null;
  supplier_kind: SupplierKind | null;
  supplier_payment_mode: PaymentMode | null;
  salesperson_id: string | null;
  brands_json: string;
  status: string;
};

type ProductRow = {
  id: string;
  code: string;
  name: string;
  product_group: ProductGroup;
  print_type: PrintType;
  pouch_style: PouchStyle | null;
  seal_type: SealType | null;
  closure: Closure | null;
  features: string;
  handle_type: HandleType;
  cut_pitch_mm: number | null;
  web_width_mm: number | null;
  finished_width_mm: number | null;
  length_mm: number | null;
  width_mm: number | null;
  thickness_mic: number | null;
  bottom_gusset_mm: number | null;
  side_gusset_mm: number | null;
  size_class: SizeClass | null;
  colour: Colour | null;
  material_spec: string | null;
  selling_price: number | null;
  silk_print_price: number | null;
  customer_id: string | null;
  pending_plate_fee: number | null;
  min_stock: number | null;
  status: string | null;
};

const PARTNER_COLUMNS =
  "id, code, name, full_name, is_customer, is_supplier, customer_payment_mode, supplier_kind, supplier_payment_mode, " +
  "salesperson_id, brands_json, status";

const PRODUCT_COLUMNS =
  "id, code, name, product_group, print_type, pouch_style, seal_type, closure, " +
  "features, handle_type, cut_pitch_mm, web_width_mm, finished_width_mm, length_mm, " +
  "width_mm, thickness_mic, bottom_gusset_mm, side_gusset_mm, size_class, colour, material_spec, " +
  "selling_price, silk_print_price, customer_id, pending_plate_fee, min_stock, status";

const decodePartnerRow = obj<PartnerRow>({
  id: text,
  code: text,
  name: text,
  full_name: nullable(text),
  is_customer: count,
  is_supplier: count,
  customer_payment_mode: nullable(oneOf(PAYMENT_MODES)),
  supplier_kind: nullable(oneOf(SUPPLIER_KINDS)),
  supplier_payment_mode: nullable(oneOf(PAYMENT_MODES)),
  salesperson_id: nullable(text),
  brands_json: text,
  status: oneOf(PARTNER_STATUSES),
});

const decodeProductRow = obj<ProductRow>({
  id: text,
  code: text,
  name: text,
  product_group: oneOf(PRODUCT_GROUPS),
  print_type: oneOf(PRINT_TYPES),
  pouch_style: nullable(oneOf(POUCH_STYLES)),
  seal_type: nullable(oneOf(SEAL_TYPES)),
  closure: nullable(oneOf(CLOSURES)),
  features: text,
  handle_type: oneOf(HANDLE_TYPES),
  cut_pitch_mm: nullable(count),
  web_width_mm: nullable(count),
  finished_width_mm: nullable(count),
  length_mm: nullable(count),
  width_mm: nullable(count),
  thickness_mic: nullable(count),
  bottom_gusset_mm: nullable(count),
  side_gusset_mm: nullable(count),
  size_class: nullable(oneOf(SIZE_CLASSES)),
  colour: nullable(oneOf(COLOURS)),
  material_spec: nullable(text),
  selling_price: nullable(count),
  silk_print_price: nullable(count),
  customer_id: nullable(text),
  pending_plate_fee: nullable(count),
  min_stock: nullable(count),
  status: nullable(oneOf(PARTNER_STATUSES)),
});

const decodeFeatures = listOf(oneOf(FEATURES));
const decodeBrands = listOf(text);

function parseBrandsJson(value: string): string[] {
  try {
    return decodeBrands(JSON.parse(value));
  } catch {
    return [];
  }
}

function parseFeatures(value: string): Feature[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error(`a product features column is not JSON: ${value}`);
  }
  return decodeFeatures(parsed);
}

function toPartner(row: PartnerRow): CatalogPartner {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    fullName: row.full_name,
    paymentMode: row.customer_payment_mode ?? "prepaid",
    salespersonId: row.salesperson_id,
    brands: parseBrandsJson(row.brands_json),
    isCustomer: row.is_customer === 1,
    isSupplier: row.is_supplier === 1,
    supplierKind: row.supplier_kind,
    supplierPaymentMode: row.supplier_payment_mode,
    active: row.status === "active",
  };
}

function toProduct(row: ProductRow, withBom: ReadonlySet<string>): CatalogProduct {
  const features = parseFeatures(row.features);
  const spec: ProductSpec = {
    productGroup: row.product_group,
    printType: row.print_type,
    pouchStyle: row.pouch_style,
    sealType: row.seal_type,
    closure: row.closure,
    features,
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
    materialSpec: row.material_spec,
  };
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    productGroup: row.product_group,
    printType: row.print_type,
    sellingPrice: row.selling_price,
    silkPrintPrice: row.silk_print_price,
    customerId: row.customer_id,
    pendingPlateFee: row.pending_plate_fee ?? 0,
    minStock: row.min_stock,
    hasBom: withBom.has(row.id),
    hasTag: features.includes("tag"),
    spec,
    active: (row.status ?? "active") === "active",
  };
}

async function productsWithBom(env: Env, productIds: string[]): Promise<Set<string>> {
  const withBom = new Set<string>();
  if (productIds.length === 0) return withBom;
  const marks = productIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select product_id from product_component where product_id in (${marks}) group by product_id`,
  )
    .bind(...productIds)
    .all<{ product_id: string }>();
  for (const row of result.results ?? []) {
    if (typeof row.product_id === "string") withBom.add(row.product_id);
  }
  return withBom;
}

export async function readCustomer(env: Env, customerId: string): Promise<CatalogPartner | null> {
  const raw = await env.DB.prepare(`select ${PARTNER_COLUMNS} from partner where id = ?`)
    .bind(customerId)
    .first<Record<string, unknown>>();
  if (raw === null) return null;
  const row = decodePartnerRow(raw);
  if (row.is_customer !== 1) return null;
  return toPartner(row);
}

export async function listCustomers(env: Env): Promise<CatalogPartner[]> {
  const result = await env.DB.prepare(
    `select ${PARTNER_COLUMNS} from partner where is_customer = 1 order by code`,
  ).all<Record<string, unknown>>();
  return (result.results ?? []).map((row) => toPartner(decodePartnerRow(row)));
}

export async function readPartner(env: Env, partnerId: string): Promise<CatalogPartner | null> {
  const raw = await env.DB.prepare(`select ${PARTNER_COLUMNS} from partner where id = ?`)
    .bind(partnerId)
    .first<Record<string, unknown>>();
  if (raw === null) return null;
  return toPartner(decodePartnerRow(raw));
}

export async function listPartners(env: Env): Promise<CatalogPartner[]> {
  const result = await env.DB.prepare(`select ${PARTNER_COLUMNS} from partner order by code`).all<
    Record<string, unknown>
  >();
  return (result.results ?? []).map((row) => toPartner(decodePartnerRow(row)));
}

export async function readProducts(
  env: Env,
  productIds: string[],
): Promise<Map<string, CatalogProduct>> {
  const found = new Map<string, CatalogProduct>();
  if (productIds.length === 0) return found;
  const marks = productIds.map(() => "?").join(",");
  const result = await env.DB.prepare(`select ${PRODUCT_COLUMNS} from product where id in (${marks})`)
    .bind(...productIds)
    .all<Record<string, unknown>>();
  const rows = (result.results ?? []).map((row) => decodeProductRow(row));
  const withBom = await productsWithBom(env, rows.map((row) => row.id));
  for (const row of rows) found.set(row.id, toProduct(row, withBom));
  return found;
}

export async function listProducts(env: Env): Promise<CatalogProduct[]> {
  const result = await env.DB.prepare(`select ${PRODUCT_COLUMNS} from product order by code`).all<
    Record<string, unknown>
  >();
  const rows = (result.results ?? []).map((row) => decodeProductRow(row));
  const withBom = await productsWithBom(env, rows.map((row) => row.id));
  return rows.map((row) => toProduct(row, withBom));
}

export type CatalogMaterial = {
  id: string;
  code: string;
  name: string;
  fullName: string | null;
  group: MaterialGroup | null;
  unit: MaterialUnit | null;
  minStock: number | null;
  active: boolean;
};

const decodeMaterialRow = obj<{
  id: string;
  code: string;
  name: string;
  full_name: string | null;
  material_group: MaterialGroup | null;
  material_unit: MaterialUnit | null;
  min_stock: number | null;
  status: string;
}>({
  id: text,
  code: text,
  name: text,
  full_name: nullable(text),
  material_group: nullable(oneOf(MATERIAL_GROUPS)),
  material_unit: nullable(oneOf(MATERIAL_UNITS)),
  min_stock: nullable(count),
  status: oneOf(PARTNER_STATUSES),
});

export async function listMaterials(env: Env): Promise<CatalogMaterial[]> {
  const result = await env.DB.prepare(
    "select id, code, name, full_name, material_group, material_unit, min_stock, status from material order by code",
  ).all<Record<string, unknown>>();
  return (result.results ?? []).map((raw) => {
    const row = decodeMaterialRow(raw);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      fullName: row.full_name,
      group: row.material_group,
      unit: row.material_unit,
      minStock: row.min_stock,
      active: row.status === "active",
    };
  });
}

export async function readBomLines(
  env: Env,
  productIds: readonly string[],
): Promise<Map<string, { materialId: string; quantityMicros: number }[]>> {
  const lines = new Map<string, { materialId: string; quantityMicros: number }[]>();
  if (productIds.length === 0) return lines;
  const marks = productIds.map(() => "?").join(",");
  const result = await env.DB.prepare(
    `select product_id, material_id, quantity_micros from product_component where product_id in (${marks}) order by created_at, id`,
  )
    .bind(...productIds)
    .all<{ product_id: string; material_id: string; quantity_micros: number }>();
  for (const row of result.results ?? []) {
    const list = lines.get(row.product_id) ?? [];
    list.push({ materialId: row.material_id, quantityMicros: Number(row.quantity_micros) });
    lines.set(row.product_id, list);
  }
  return lines;
}
