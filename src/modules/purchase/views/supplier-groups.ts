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

export const INACTIVE_SUPPLIERS = [
  "MỘC ẤN",
  "BAO BÌ AB",
  "XANH DƯƠNG",
  "HẢI ÂU",
  "ĐÔNG VÂN MIỀN NAM",
] as const;

function inListedOrder(
  names: readonly string[],
  suppliers: SupplierOption[],
): SupplierOption[] {
  const byName = new Map(
    suppliers.map((supplier) => [supplier.name, supplier]),
  );
  return names.flatMap((name) => {
    const found = byName.get(name);
    return found === undefined ? [] : [found];
  });
}

function byKind(
  suppliers: SupplierOption[],
  kind: SupplierOption["supplierKind"],
): SupplierOption[] {
  return suppliers.filter((supplier) => supplier.supplierKind === kind);
}

function listedThenRest(
  names: readonly string[],
  suppliers: SupplierOption[],
): SupplierOption[] {
  const listed = inListedOrder(names, suppliers);
  const listedIds = new Set(listed.map((supplier) => supplier.id));
  return [...listed, ...suppliers.filter((s) => !listedIds.has(s.id))];
}

export function orderFilmSuppliers(
  suppliers: SupplierOption[],
): SupplierOption[] {
  return listedThenRest(FILM_SUPPLIERS, byKind(suppliers, "printed_film"));
}

export function stockMaterialSuppliers(
  suppliers: SupplierOption[],
): SupplierOption[] {
  return listedThenRest(STOCK_SUPPLIERS, byKind(suppliers, "material"));
}

function scopedMaterials(
  supplierName: string,
  materials: MaterialOption[],
): MaterialOption[] | null {
  switch (supplierName) {
    case "SUNGDO":
      return materials.filter((material) => material.group === "chemical");
    case "TIẾN PHÁT":
      return materials.filter((material) => material.group === "packaging");
    case "VÒI ACCESS":
      return materials.filter((material) => material.group === "accessory");
    case "TẠ MINH":
      return materials.filter(
        (material) => material.group === "film" && material.unit === "kg",
      );
    default:
      return null;
  }
}

export function materialsForSupplier(
  supplierName: string,
  materials: MaterialOption[],
): MaterialOption[] {
  const scoped = scopedMaterials(supplierName, materials);
  if (scoped === null || scoped.length === 0) return materials;
  return scoped;
}
