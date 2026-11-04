import type { ProductGroup } from "./product.ts";

export type BomUnit = "kg" | "meter" | "piece";

export const BOM_UNITS: Record<ProductGroup, { quantity: BomUnit; per: BomUnit }> = {
  laminated_pouch: { quantity: "meter", per: "piece" },
  laminated_roll: { quantity: "meter", per: "meter" },
  single_film_pouch: { quantity: "kg", per: "kg" },
  tui_ngcs: { quantity: "piece", per: "piece" },
};

export function bomUnits(group: ProductGroup): { quantity: BomUnit; per: BomUnit } {
  return BOM_UNITS[group];
}

export const BOM_QUANTITY_SCALE = 1_000_000;
export const BOM_LINE_LIMIT = 100;

export type BomLineInput = {
  materialId: string;
  quantityMicros: number;
};

export type BomLineRow = BomLineInput & {
  code: string;
  name: string;
  quantity: string;
};

export type BomVersionRow = {
  version: number;
  createdAt: string;
  lines: BomLineRow[];
};

export type BomErrorCode =
  | "invalid_bom_lines"
  | "invalid_bom_quantity"
  | "duplicate_bom_material"
  | "unknown_material"
  | "bom_version_locked"
  | "bom_version_not_found";

export class BomError extends Error {
  readonly code: BomErrorCode;

  constructor(code: BomErrorCode, message: string) {
    super(message);
    this.name = "BomError";
    this.code = code;
  }
}

const QUANTITY_PATTERN = /^\d{1,9}(?:\.\d{1,6})?$/;

export function parseBomQuantity(value: unknown): number {
  const text =
    typeof value === "number"
      ? String(value)
      : typeof value === "string"
        ? value.trim()
        : "";
  if (!QUANTITY_PATTERN.test(text)) {
    throw new BomError(
      "invalid_bom_quantity",
      "a BOM quantity is a positive decimal with at most six decimal places",
    );
  }
  const micros = Math.round(Number(text) * BOM_QUANTITY_SCALE);
  if (!Number.isSafeInteger(micros) || micros <= 0) {
    throw new BomError("invalid_bom_quantity", "a BOM quantity is greater than zero");
  }
  return micros;
}

export function formatBomQuantity(micros: number): string {
  const whole = Math.floor(micros / BOM_QUANTITY_SCALE);
  const fraction = String(micros % BOM_QUANTITY_SCALE)
    .padStart(6, "0")
    .replace(/0+$/, "");
  return fraction === "" ? String(whole) : `${whole}.${fraction}`;
}

function materialIdOf(entry: unknown): string {
  if (entry === null || typeof entry !== "object") {
    throw new BomError("invalid_bom_lines", "a BOM line is an object");
  }
  const value = (entry as Record<string, unknown>).materialId;
  if (typeof value !== "string" || value.trim() === "") {
    throw new BomError("invalid_bom_lines", "a BOM line names a material");
  }
  return value.trim();
}

export function parseBomLines(raw: unknown): BomLineInput[] {
  const lines =
    raw !== null && typeof raw === "object"
      ? (raw as Record<string, unknown>).lines
      : null;
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > BOM_LINE_LIMIT) {
    throw new BomError(
      "invalid_bom_lines",
      `a BOM version carries 1 to ${BOM_LINE_LIMIT} material lines`,
    );
  }
  const parsed: BomLineInput[] = [];
  const seen = new Set<string>();
  for (const entry of lines) {
    const materialId = materialIdOf(entry);
    if (seen.has(materialId)) {
      throw new BomError("duplicate_bom_material", "a BOM version names each material once");
    }
    seen.add(materialId);
    parsed.push({
      materialId,
      quantityMicros: parseBomQuantity((entry as Record<string, unknown>).quantity),
    });
  }
  return parsed;
}
