import { describe, expect, it } from "vitest";

import {
  FILM_SUPPLIERS,
  INACTIVE_SUPPLIERS,
  STOCK_SUPPLIERS,
  materialsForSupplier,
  orderFilmSuppliers,
  stockMaterialSuppliers,
} from "./supplier-groups.ts";
import type { MaterialOption, SupplierOption } from "./types.ts";

function supplier(
  name: string,
  kind: "material" | "printed_film" | "silk" = "material",
): SupplierOption {
  return {
    id: `id-${name}`,
    code: name,
    name,
    supplierKind: kind,
    paymentMode: "postpaid",
  };
}

function material(
  name: string,
  group: string,
  unit: MaterialOption["unit"] = "kg",
): MaterialOption {
  return { id: `id-${name}`, code: name, name, fullName: name, group, unit };
}

describe("purchase supplier groups", () => {
  it("splits the catalog 1-to-1 with no duplicates", () => {
    const all = [...FILM_SUPPLIERS, ...STOCK_SUPPLIERS];
    expect(new Set(all).size).toBe(all.length);
    expect(STOCK_SUPPLIERS).toHaveLength(7);
    expect(FILM_SUPPLIERS).toHaveLength(3);
    expect(INACTIVE_SUPPLIERS).toHaveLength(5);
  });

  it("lists film suppliers in catalog order and hides the retired list", () => {
    const suppliers = [
      supplier("BAO BÌ AB"),
      supplier("TUỆ NHI", "printed_film"),
      supplier("TRANG TÍN", "printed_film"),
      supplier("KIẾN TÂM", "printed_film"),
      supplier("BÁCH SINH", "printed_film"),
      supplier("ANH TÙNG", "silk"),
      supplier("TRANG TÍN CŨ", "material"),
    ];
    expect(orderFilmSuppliers(suppliers).map((entry) => entry.name)).toEqual([
      "TRANG TÍN",
      "KIẾN TÂM",
      "TUỆ NHI",
      "BÁCH SINH",
    ]);
  });

  it("lists every material supplier in catalog order and hides printed_film and silk suppliers", () => {
    const suppliers = [
      ...[...STOCK_SUPPLIERS].reverse().map((name) => supplier(name)),
      supplier("NCC Vật Tư Phụ"),
      supplier("TRANG TÍN", "printed_film"),
      supplier("ANH TÙNG", "silk"),
    ];
    expect(
      stockMaterialSuppliers(suppliers).map((entry) => entry.name),
    ).toEqual([...STOCK_SUPPLIERS, "NCC Vật Tư Phụ"]);
  });

  it("lists every active printed_film/material supplier after the catalog order", () => {
    const suppliers = [
      supplier("TRANG TÍN", "printed_film"),
      supplier("BÁCH SINH", "printed_film"),
      supplier("SUNGDO"),
      supplier("NCC vật tư lạ"),
      supplier("MỘC ẤN", "silk"),
      supplier("BAO BÌ AB", "printed_film"),
    ];
    expect(orderFilmSuppliers(suppliers).map((entry) => entry.name)).toEqual([
      "TRANG TÍN",
      "BÁCH SINH",
      "BAO BÌ AB",
    ]);
    expect(
      stockMaterialSuppliers(suppliers).map((entry) => entry.name),
    ).toEqual(["SUNGDO", "NCC vật tư lạ"]);
  });

  it("scopes SUNGDO to chemicals and VÒI ACCESS to accessories", () => {
    const materials = [
      material("Keo CL-3192K", "chemical"),
      material("Thùng Carton 5 Lớp", "packaging", "piece"),
      material("Vòi PE 16mm", "accessory", "piece"),
    ];
    expect(
      materialsForSupplier("SUNGDO", materials).map((entry) => entry.name),
    ).toEqual(["Keo CL-3192K"]);
    expect(
      materialsForSupplier("VÒI ACCESS", materials).map((entry) => entry.name),
    ).toEqual(["Vòi PE 16mm"]);
    expect(
      materialsForSupplier("TIẾN PHÁT", materials).map((entry) => entry.name),
    ).toEqual(["Thùng Carton 5 Lớp"]);
  });

  it("falls back to every material when the catalog carries none of the group", () => {
    const materials = [material("Keo CL-3192K", "chemical")];
    expect(materialsForSupplier("DONG YUN", materials)).toEqual(materials);
    expect(materialsForSupplier("SUNGDO", [])).toEqual([]);
  });
});
