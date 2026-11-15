import { labelFor, labelMap } from "../../../labels/index.ts";
import type { BomUnit } from "../model/bom.ts";
import type { MaterialGroup, MaterialUnit } from "../model/material.ts";
import type { PartnerStatus, PaymentMode, SupplierKind } from "../model/partner.ts";
import type { PrintToolLocation } from "../model/print-tool.ts";
import type {
  AccessoryStep,
  Closure,
  Colour,
  Feature,
  HandleType,
  PrintType,
  ProductGroup,
  PouchStyle,
  SealType,
  SizeClass,
} from "../model/product.ts";

export const LABEL = {
  partner: labelFor("entity", "partner"),
  customer: labelFor("entity", "customer"),
  supplier: labelFor("entity", "supplier"),
  material: labelFor("entity", "material"),
  product: labelFor("entity", "product"),
  printTool: labelFor("entity", "print_tool"),
  employee: labelFor("entity", "employee"),
} as const;

export const PRINT_TOOL_LOCATION_LABEL: Record<PrintToolLocation, string> = labelMap("location");

export const PAYMENT_LABEL: Record<PaymentMode, string> = labelMap("payment_mode");

export const SUPPLIER_KIND_LABEL: Record<SupplierKind, string> = labelMap("supplier_kind");

export const STATUS_LABEL: Record<PartnerStatus, string> = labelMap("partner_status");

export const PRODUCT_GROUP_LABEL: Record<ProductGroup, string> = labelMap("product_group");

export const PRINT_TYPE_LABEL: Record<PrintType, string> = labelMap("print_type");

export const POUCH_STYLE_LABEL: Record<PouchStyle, string> = labelMap("pouch_style");

export const SEAL_TYPE_LABEL: Record<SealType, string> = labelMap("seal_type");

export const CLOSURE_LABEL: Record<Closure, string> = labelMap("closure");

export const FEATURE_LABEL: Record<Feature, string> = labelMap("feature");

export const HANDLE_TYPE_LABEL: Record<HandleType, string> = labelMap("handle_type");

export const SIZE_CLASS_LABEL: Record<SizeClass, string> = labelMap("size_class");

export const COLOUR_LABEL: Record<Colour, string> = labelMap("colour");

export const BOM_UNIT_LABEL: Record<BomUnit, string> = labelMap("unit");

export const MATERIAL_GROUP_LABEL: Record<MaterialGroup, string> = {
  film: labelFor("material_group", "film"),
  chemical: labelFor("material_group", "chemical"),
  packaging: labelFor("material_group", "packaging"),
  // A material's group reuses the stock-group row of the same name; the glossary declares accessory
  // and scrap that way instead of giving them a material_group row of their own.
  accessory: labelFor("stock_group", "accessory"),
  scrap: labelFor("stock_group", "scrap"),
};

export const MATERIAL_UNIT_LABEL: Record<MaterialUnit, string> = labelMap("unit");

export const ACCESSORY_STEP_LABEL: Record<AccessoryStep, string> = labelMap("work_step");

export const TERM = {
  create_partner: labelFor("action", "create_partner"),
  deactivate_partner: labelFor("action", "deactivate_partner"),
  save: labelFor("action", "save"),
  material_group: labelFor("field", "material_group"),
  material_spec: labelFor("field", "material_spec"),
  material_unit: labelFor("field", "unit"),
  create_material: labelFor("action", "create_material"),
  product_name: labelFor("field", "product_name"),
  create_product: labelFor("action", "create_product"),
  product_group: labelFor("field", "product_group"),
  print_type: labelFor("field", "print_type"),
  pouch_style: labelFor("field", "pouch_style"),
  seal_type: labelFor("field", "seal_type"),
  closure: labelFor("field", "closure"),
  features: labelFor("field", "features"),
  handle_type: labelFor("field", "handle_type"),
  cut_pitch: labelFor("field", "cut_pitch_mm"),
  web_width: labelFor("field", "web_width_mm"),
  finished_width: labelFor("field", "finished_width_mm"),
  length: labelFor("field", "length_mm"),
  width: labelFor("field", "width_mm"),
  thickness: labelFor("field", "thickness_um"),
  bottom_gusset: labelFor("field", "bottom_gusset_mm"),
  side_gusset: labelFor("field", "side_gusset_mm"),
  size_class: labelFor("field", "size_class"),
  colour: labelFor("field", "colour"),
  material_spec_product_ref: labelFor("field", "material_spec_product_ref"),
  selling_price: labelFor("field", "selling_price"),
  bom: labelFor("entity", "bom"),
  bom_quantity: labelFor("field", "quantity"),
  bom_unit: labelFor("field", "unit"),
  bom_empty: labelFor("field", "bom_empty"),
  bom_add_line: labelFor("action", "bom_add_line"),
  bom_remove_line: labelFor("action", "bom_remove_line"),
  bom_save: labelFor("action", "bom_save"),
  price_refused: labelFor("refusal", "price_refused"),
  print_tool_code: labelFor("field", "print_tool_code"),
  print_tool_location: labelFor("field", "print_tool_location"),
  create_print_tool: labelFor("action", "create_print_tool"),
} as const;
