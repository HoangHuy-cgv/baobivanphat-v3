import { createHash } from "node:crypto";

export const EXCLUDED_EMPLOYEE_CODES = new Set([
  "NV-00012",
  "NV-00028",
  "NV-00029",
  "NV-00030",
  "NV-00031",
  "NV-00032",
  "NV-00033",
  "NV-00034",
]);

const SILK_SUPPLIER_NAME = "ANH TÙNG";
const WAREHOUSE_EMPLOYEE_CODE = "NV-00035";

const STOPPED_PARTNER_CODES = new Map([
  ["MỘC ẤN", "second silk shop; supply.md section 7 keeps one, ANH TÙNG"],
  ["ĐÔNG VÂN MIỀN NAM", "duplicate cylinder supplier of DONG YUN; DT-00324 is the complete row"],
]);

const STOPPED_PRODUCT_CODES = new Map([
  ["SP-00005", "colour Xanh Dương is outside the five catalogue colours"],
  ["SP-00007", "the name names no catalogue colour"],
  ["SP-00011", "colour Xanh Dương is outside the five catalogue colours"],
  ["SP-00013", "colour Trắng is outside the five catalogue colours"],
  ["SP-00014", "unprinted, so it carries no catalogue colour"],
  ["SP-00022", "side_gusset is not a style of single_film_pouch in pouch-matrix section 6"],
]);

const GROUP_BY_MAIN = new Map([
  ["tui_mang_ghep", "laminated_pouch"],
  ["cuon_mang_ghep", "laminated_roll"],
  ["tui_mang_don", "single_film_pouch"],
  ["tui_ngcs", "tui_ngcs"],
]);

const PRINT_TYPE_BY_GROUP = new Map([
  ["laminated_pouch", "rotogravure"],
  ["laminated_roll", "rotogravure"],
  ["single_film_pouch", "silk_screen"],
  ["tui_ngcs", "silk_screen"],
]);

const STYLE_BY_V1 = new Map([
  ["standup_doypack", "stand_up_pouch"],
  ["die_cut", "die_cut_handle"],
  ["side_gusset_center_seal", "side_gusset"],
  ["three_side_seal", "three_side_seal"],
  ["t_shirt_bag", "t_shirt_bag"],
  ["side_gusset", "side_gusset"],
  ["roll_stock", null],
]);

const STYLES_BY_GROUP = new Map([
  ["laminated_pouch", ["stand_up_pouch", "three_side_seal", "side_gusset", "flat_bottom_pouch", "quad_seal", "pillow_bag"]],
  ["laminated_roll", [null]],
  ["single_film_pouch", ["t_shirt_bag", "die_cut_handle"]],
  ["tui_ngcs", ["stand_up_pouch"]],
]);

const NGCS_PAIRS = new Map([
  ["SP-00001", { colour: "red", sizeClass: "large" }],
  ["SP-00002", { colour: "black", sizeClass: "large" }],
  ["SP-00003", { colour: "yellow", sizeClass: "large" }],
  ["SP-00004", { colour: "pink", sizeClass: "large" }],
  ["SP-00006", { colour: "purple", sizeClass: "large" }],
  ["SP-00008", { colour: "pink", sizeClass: "medium" }],
  ["SP-00009", { colour: "purple", sizeClass: "medium" }],
  ["SP-00010", { colour: "black", sizeClass: "small" }],
  ["SP-00012", { colour: "yellow", sizeClass: "small" }],
]);

const LOCATION_BY_NAME = new Map([
  ["VẠN PHÁT", "vanphat"],
  ["TRANG TÍN", "trang_tin"],
  ["KIẾN TÂM", "kien_tam"],
  ["TUỆ NHI", "tue_nhi"],
]);

const ROLE_BY_V1 = new Map([
  ["worker", "technician"],
  ["Admin", "director"],
  ["technician", "technician"],
  ["sales", "sales"],
  ["accountant", "accountant"],
  ["workshop_manager", "workshop_manager"],
  ["director", "director"],
]);

export const IMPORT_MARKER_SOURCE = "v1-export-2026-10-26";

const NAME_LIMIT = 200;

export function stableId(kind, code) {
  const digest = createHash("sha256").update(`${kind}:${code}`).digest("hex");
  return [
    digest.slice(0, 8),
    digest.slice(8, 12),
    `4${digest.slice(13, 16)}`,
    `8${digest.slice(17, 20)}`,
    digest.slice(20, 32),
  ].join("-");
}

function trimmed(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text === "" ? null : text;
}

function positiveInt(value) {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return Math.round(number);
}

function stopped(code, reason) {
  return { code, reason };
}

export function mapPartners(rows) {
  const carry = [];
  const stop = [];
  const seen = new Set();
  for (const row of rows) {
    const code = trimmed(row.code);
    if (code === null) {
      stop.push(stopped(String(row.id), "no partner code"));
      continue;
    }
    if (seen.has(code)) {
      stop.push(stopped(code, "duplicate partner code in the export"));
      continue;
    }
    seen.add(code);
    const blocked = STOPPED_PARTNER_CODES.get(String(row.short_name ?? "").trim());
    if (blocked) {
      stop.push(stopped(code, blocked));
      continue;
    }
    const name = trimmed(row.short_name) ?? trimmed(row.full_name);
    if (name === null || name.length > NAME_LIMIT) {
      stop.push(stopped(code, "partner name is empty or over 200 characters"));
      continue;
    }
    const isCustomer = Number(row.is_customer) === 1;
    const isSupplier = Number(row.is_supplier) === 1;
    if (!isCustomer && !isSupplier) {
      stop.push(stopped(code, "no role"));
      continue;
    }
    const silk = name === SILK_SUPPLIER_NAME;
    carry.push({
      id: stableId("partner", code),
      code,
      name,
      fullName: trimmed(row.full_name),
      taxCode: trimmed(row.tax_code),
      isCustomer,
      customerPaymentMode: isCustomer ? "prepaid" : null,
      salespersonId: null,
      isSupplier,
      supplierKind: isSupplier ? (silk ? "silk" : "material") : null,
      supplierPaymentMode: isSupplier ? (silk ? "postpaid" : "prepaid") : null,
      status: "active",
    });
  }
  return { carry, stop };
}

export function mapMaterials(rows) {
  const carry = [];
  const stop = [];
  const seen = new Set();
  for (const row of rows) {
    const code = trimmed(row.code);
    if (code === null || seen.has(code)) {
      stop.push(stopped(code ?? String(row.id), "no material code or a duplicate"));
      continue;
    }
    seen.add(code);
    const name = trimmed(row.short_name) ?? trimmed(row.full_name);
    if (name === null || name.length > NAME_LIMIT) {
      stop.push(stopped(code, "material name is empty or over 200 characters"));
      continue;
    }
    carry.push({ id: stableId("material", code), code, name });
  }
  return { carry, stop };
}

export function mapEmployees(rows) {
  const carry = [];
  const stop = [];
  const seen = new Set();
  for (const row of rows) {
    const code = trimmed(row.code);
    if (code === null || seen.has(code)) {
      stop.push(stopped(code ?? String(row.id), "no employee code or a duplicate"));
      continue;
    }
    seen.add(code);
    if (EXCLUDED_EMPLOYEE_CODES.has(code)) {
      stop.push(stopped(code, "excluded by v3-employee-exclusions and v3-employee-exclusions-round-2"));
      continue;
    }
    const role = code === WAREHOUSE_EMPLOYEE_CODE ? "warehouse" : ROLE_BY_V1.get(trimmed(row.role));
    if (!role) {
      stop.push(stopped(code, `no v3 role for ${String(row.role)}`));
      continue;
    }
    const name = trimmed(row.full_name) ?? trimmed(row.name);
    if (name === null || name.length > NAME_LIMIT) {
      stop.push(stopped(code, "employee name is empty or over 200 characters"));
      continue;
    }
    const phone = trimmed(row.phone) ?? code;
    carry.push({
      id: stableId("employee", code),
      userId: stableId("user", code),
      accountId: stableId("account", code),
      code,
      name,
      shortName: trimmed(row.short_name) ?? name,
      phone,
      email: `${code.toLowerCase()}@import.baobivanphat.invalid`,
      role,
      useApp: code === WAREHOUSE_EMPLOYEE_CODE ? 0 : Number(row.use_app) === 1 ? 1 : 0,
      status: Number(row.active) === 1 ? "active" : "inactive",
    });
  }
  return { carry, stop };
}

export function mapProducts(rows) {
  const carry = [];
  const stop = [];
  const seen = new Set();
  for (const row of rows) {
    const code = trimmed(row.code);
    if (code === null || seen.has(code)) {
      stop.push(stopped(code ?? String(row.id), "no product code or a duplicate"));
      continue;
    }
    seen.add(code);
    const blocked = STOPPED_PRODUCT_CODES.get(code);
    if (blocked) {
      stop.push(stopped(code, blocked));
      continue;
    }
    const productGroup = GROUP_BY_MAIN.get(trimmed(row.main_group));
    if (!productGroup) {
      stop.push(stopped(code, `no v3 group for ${String(row.main_group)}`));
      continue;
    }
    const name = trimmed(row.short_name) ?? trimmed(row.full_name);
    if (name === null || name.length > NAME_LIMIT) {
      stop.push(stopped(code, "product name is empty or over 200 characters"));
      continue;
    }
    const rawStyle = trimmed(row.pouch_style);
    let pouchStyle = null;
    if (rawStyle !== null) {
      if (!STYLE_BY_V1.has(rawStyle)) {
        stop.push(stopped(code, `style ${rawStyle} is not in the v1 to v3 map`));
        continue;
      }
      pouchStyle = STYLE_BY_V1.get(rawStyle);
    }
    if (pouchStyle !== null && !STYLES_BY_GROUP.get(productGroup).includes(pouchStyle)) {
      stop.push(
        stopped(code, `${String(pouchStyle)} is not a style of ${productGroup} in pouch-matrix section 6`),
      );
      continue;
    }
    const pair = productGroup === "tui_ngcs" ? NGCS_PAIRS.get(code) : null;
    if (productGroup === "tui_ngcs" && !pair) {
      stop.push(stopped(code, "no approved colour and size for this tui_ngcs row"));
      continue;
    }
    carry.push({
      id: stableId("product", code),
      code,
      name,
      productGroup,
      printType: PRINT_TYPE_BY_GROUP.get(productGroup),
      pouchStyle,
      sealType: null,
      closure:
        (trimmed(row.closure_type) ?? "").startsWith("spout") || Number(row.has_spout) === 1
          ? "spout"
          : null,
      features: Number(row.has_tag) === 1 ? ["tag"] : [],
      handleType: Number(row.has_handle) === 1 ? "fit_handle" : "none",
      cutPitchMm: null,
      webWidthMm: null,
      finishedWidthMm: null,
      lengthMm: positiveInt(row.length_mm),
      widthMm: positiveInt(row.width_mm),
      thicknessMic: positiveInt(row.thickness_mic),
      bottomGussetMm: positiveInt(row.bottom_gusset_mm),
      sideGussetMm: positiveInt(row.side_gusset_mm),
      sizeClass: pair?.sizeClass ?? null,
      colour: pair?.colour ?? null,
      sellingPrice: positiveInt(row.standard_price_vnd),
    });
  }
  return { carry, stop };
}

const ENGRAVING_CODE = /^[A-Z0-9]{1,32}$/;

export function mapPrintTools(rows) {
  const carry = [];
  const stop = [];
  const seen = new Set();
  for (const row of rows) {
    const code = (trimmed(row.ma_truc) ?? "").toUpperCase();
    if (code === "") {
      stop.push(stopped(trimmed(row.code) ?? String(row.id), "no engraving code on the set"));
      continue;
    }
    if (!ENGRAVING_CODE.test(code)) {
      stop.push(stopped(code, "engraving code is not 1 to 32 letters or digits"));
      continue;
    }
    if (seen.has(code)) {
      stop.push(stopped(code, "engraving code is already carried by another set"));
      continue;
    }
    seen.add(code);
    const product = trimmed(row.mau_in);
    if (product === null || product.length > NAME_LIMIT) {
      stop.push(stopped(code, "product name is empty or over 200 characters"));
      continue;
    }
    const location = LOCATION_BY_NAME.get(trimmed(row.vi_tri));
    if (!location) {
      stop.push(stopped(code, `location ${String(row.vi_tri)} is not one of the five codes`));
      continue;
    }
    carry.push({
      id: stableId("print_tool", code),
      code,
      partnerId: null,
      product,
      location,
    });
  }
  return { carry, stop };
}

function highestValue(rows, prefix) {
  let highest = 0;
  for (const row of rows) {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(String(row.code ?? "").trim());
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return highest;
}

export function codeReservations({ partners, materials, products, employees }) {
  return [
    { series: "DT", value: highestValue(partners, "DT") },
    { series: "NVL", value: highestValue(materials, "NVL") },
    { series: "SP", value: highestValue(products, "SP") },
    { series: "NV", value: highestValue(employees, "NV") },
  ].filter((reservation) => reservation.value > 0);
}
