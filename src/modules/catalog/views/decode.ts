import { count, listOf, nullable, obj, oneOf, text, type Decoder } from "../../platform/public.ts";

function optionalStringList(value: unknown): string[] {
  return value === undefined || value === null ? [] : listOf(text)(value);
}

const optZeroCount: Decoder<number> = (value) => (value === undefined ? 0 : count(value));
const optStatus: Decoder<PartnerStatus> = (value) =>
  value === undefined ? "active" : oneOf(PARTNER_STATUSES)(value);

import type { BomLineRow } from "../model/bom.ts";
import type { MaterialRow } from "../model/material.ts";
import { MATERIAL_GROUPS, MATERIAL_UNITS } from "../model/material.ts";
import type { CustomerRole, PartnerRow, SupplierRole } from "../model/partner.ts";
import type { PartnerStatus } from "../model/partner.ts";
import {
  PARTNER_STATUSES,
  PAYMENT_MODES,
  SUPPLIER_KINDS,
} from "../model/partner.ts";
import type { PrintToolRow } from "../model/print-tool.ts";
import { PRINT_TOOL_LOCATIONS } from "../model/print-tool.ts";
import type { ProductRow } from "../model/product.ts";
import {
  ACCESSORY_STEPS,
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

const decodeCustomerRole = obj<CustomerRole>({
  paymentMode: oneOf(PAYMENT_MODES),
  salespersonId: nullable(text),
});

const decodeSupplierRole = obj<SupplierRole>({
  paymentMode: oneOf(PAYMENT_MODES),
  kind: oneOf(SUPPLIER_KINDS),
});

export const decodePartnerRow = obj<PartnerRow>({
  id: text,
  code: text,
  name: text,
  fullName: nullable(text),
  taxCode: nullable(text),
  contactName: nullable(text),
  contactPhone: nullable(text),
  shippingAddress: nullable(text),
  brands: optionalStringList,
  status: oneOf(PARTNER_STATUSES),
  customer: nullable(decodeCustomerRole),
  supplier: nullable(decodeSupplierRole),
});

export const decodeMaterialRow = obj<MaterialRow>({
  id: text,
  code: text,
  name: text,
  fullName: nullable(text),
  group: nullable(oneOf(MATERIAL_GROUPS)),
  spec: nullable(text),
  unit: nullable(oneOf(MATERIAL_UNITS)),
  widthMm: nullable(count),
  thicknessMic: nullable(count),
  kind: nullable(text),
  packKg: nullable(count),
  mixNote: nullable(text),
  sizeMm: nullable(count),
  colour: nullable(text),
  lengthMm: nullable(count),
  heightMm: nullable(count),
  ply: nullable(count),
});

export const decodeBomLineRow = obj<BomLineRow>({
  materialId: text,
  quantityMicros: count,
  code: text,
  name: text,
  quantity: text,
});

export const decodePrintToolRow = obj<PrintToolRow>({
  product: text,
  partnerId: nullable(text),
  location: oneOf(PRINT_TOOL_LOCATIONS),
  id: text,
  code: text,
});

export const decodeProductRow = obj<ProductRow>({
  id: text,
  code: text,
  name: text,
  productGroup: oneOf(PRODUCT_GROUPS),
  printType: oneOf(PRINT_TYPES),
  pouchStyle: nullable(oneOf(POUCH_STYLES)),
  sealType: nullable(oneOf(SEAL_TYPES)),
  closure: nullable(oneOf(CLOSURES)),
  features: listOf(oneOf(FEATURES)),
  handleType: oneOf(HANDLE_TYPES),
  cutPitchMm: nullable(count),
  webWidthMm: nullable(count),
  finishedWidthMm: nullable(count),
  lengthMm: nullable(count),
  widthMm: nullable(count),
  thicknessMic: nullable(count),
  bottomGussetMm: nullable(count),
  sideGussetMm: nullable(count),
  sizeClass: nullable(oneOf(SIZE_CLASSES)),
  colour: nullable(oneOf(COLOURS)),
  materialSpec: (value) => (value === undefined ? null : nullable(text)(value)),
  sellingPrice: nullable(count),
  silkPrintPrice: (value) => (value === undefined ? null : nullable(count)(value)),
  customerId: (value) => (value === undefined ? null : nullable(text)(value)),
  pendingPlateFee: optZeroCount,
  lanes: nullable(count),
  accessorySteps: listOf(oneOf(ACCESSORY_STEPS)),
  status: optStatus,
  bom: listOf(decodeBomLineRow),
});
