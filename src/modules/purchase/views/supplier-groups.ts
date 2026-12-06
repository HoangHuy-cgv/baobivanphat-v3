import type { MaterialOption, SupplierOption } from "./types.ts";

export const FILM_SUPPLIERS = ["TRANG TÍN", "KIẾN TÂM", "TUỆ NHI"] as const;

export const STOCK_SUPPLIERS = [
  "SUNGDO",
  "DONG YUN",
  "TIẾN PHÁT",
  "KIM MINH",
  "VÒI ACCESS",
  "TẠ MINH",
  "DAO LINH ĐẠT THÀNH",
] as const;

export const SILK_SUPPLIER = "ANH TÙNG";

export const INACTIVE_SUPPLIERS = [
  "MỘC ẤN",
  "BAO BÌ AB",
  "XANH DƯƠNG",
  "HẢI ÂU",
  "ĐÔNG VÂN MIỀN NAM",
] as const;

const KNOWN_SUPPLIERS = new Set<string>([...FILM_SUPPLIERS, ...STOCK_SUPPLIERS, SILK_SUPPLIER, ...INACTIVE_SUPPLIERS]);

function inListedOrder(names: readonly string[], suppliers: SupplierOption[]): SupplierOption[] {
  const byName = new Map(suppliers.map((supplier) => [supplier.name, supplier]));
  return names.flatMap((name) => {
    const found = byName.get(name);
    return found === undefined ? [] : [found];
  });
}

function extraSuppliers(names: readonly string[], suppliers: SupplierOption[]): SupplierOption[] {
  const listed = new Set<string>(names);
  return suppliers
    .filter((supplier) => !listed.has(supplier.name) && !KNOWN_SUPPLIERS.has(supplier.name))
    .sort((left, right) => left.name.localeCompare(right.name, "vi"));
}

function activeMaterials(suppliers: SupplierOption[]): SupplierOption[] {
  return suppliers.filter((supplier) => supplier.supplierKind === "material");
}

export function orderFilmSuppliers(suppliers: SupplierOption[]): SupplierOption[] {
  const materials = activeMaterials(suppliers);
  return [...inListedOrder(FILM_SUPPLIERS, materials), ...extraSuppliers(FILM_SUPPLIERS, materials)];
}

export function stockMaterialSuppliers(suppliers: SupplierOption[]): SupplierOption[] {
  const materials = activeMaterials(suppliers);
  return [...inListedOrder(STOCK_SUPPLIERS, materials), ...extraSuppliers(STOCK_SUPPLIERS, materials)];
}

function scopedMaterials(supplierName: string, materials: MaterialOption[]): MaterialOption[] | null {
  switch (supplierName) {
    case "SUNGDO":
      return materials.filter((material) => material.group === "chemical");
    case "TIẾN PHÁT":
      return materials.filter((material) => material.group === "packaging");
    case "VÒI ACCESS":
      return materials.filter((material) => material.group === "accessory");
    case "TẠ MINH":
      return materials.filter((material) => material.group === "film" && material.unit === "kg");
    default:
      return null;
  }
}

export function materialsForSupplier(supplierName: string, materials: MaterialOption[]): MaterialOption[] {
  const scoped = scopedMaterials(supplierName, materials);
  if (scoped === null || scoped.length === 0) return materials;
  return scoped;
}
