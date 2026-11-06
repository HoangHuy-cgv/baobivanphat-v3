import { describe, expect, it } from "vitest";

import {
  MaterialError,
  materialChanges,
  parseMaterialInput,
} from "./material.ts";

function refusal(run: () => void): string | null {
  try {
    run();
    return null;
  } catch (error) {
    return error instanceof MaterialError ? error.code : "not_a_material_error";
  }
}

describe("parseMaterialInput detail fields", () => {
  it("accepts empty detail fields as no value", () => {
    const omitted = parseMaterialInput({ name: "Màng PET 12" });
    expect(omitted).toEqual({ name: "Màng PET 12" });
    expect(omitted.group ?? null).toBeNull();
    expect(omitted.spec ?? null).toBeNull();
    expect(omitted.unit ?? null).toBeNull();
    expect(
      parseMaterialInput({ name: "Màng PET 12", group: "", spec: "  ", unit: null }),
    ).toEqual({ name: "Màng PET 12", group: null, spec: null, unit: null });
  });

  it("accepts every group and unit code", () => {
    for (const group of ["film", "chemical", "accessory", "packaging", "scrap", "waste"]) {
      expect(parseMaterialInput({ name: "X", group }).group).toBe(group);
    }
    for (const unit of ["meter", "kg", "piece", "roll"]) {
      expect(parseMaterialInput({ name: "X", unit }).unit).toBe(unit);
    }
  });

  it("trims the spec and keeps a 200-character spec", () => {
    expect(parseMaterialInput({ name: "X", spec: "  PET 12mic  " }).spec).toBe("PET 12mic");
    expect(parseMaterialInput({ name: "X", spec: "s".repeat(200) }).spec).toBe("s".repeat(200));
  });

  it("refuses a group outside the six codes", () => {
    expect(refusal(() => parseMaterialInput({ name: "X", group: "fabric" }))).toBe(
      "invalid_material_group",
    );
  });

  it("refuses a spec longer than 200 characters", () => {
    expect(refusal(() => parseMaterialInput({ name: "X", spec: "s".repeat(201) }))).toBe(
      "invalid_material_spec",
    );
  });

  it("refuses a unit outside the four codes", () => {
    expect(refusal(() => parseMaterialInput({ name: "X", unit: "box" }))).toBe(
      "invalid_material_unit",
    );
  });
});

describe("materialChanges detail fields", () => {
  it("writes one row per changed field", () => {
    expect(
      materialChanges(
        { name: "Màng PET", group: null, spec: null, unit: null },
        { name: "Màng PET", group: "film", spec: "12mic", unit: "roll" },
      ),
    ).toEqual([
      { field: "group", before: null, after: "film" },
      { field: "spec", before: null, after: "12mic" },
      { field: "unit", before: null, after: "roll" },
    ]);
  });

  it("writes a row when a field is cleared", () => {
    expect(
      materialChanges(
        { name: "Màng PET", group: "film", spec: "12mic", unit: "roll" },
        { name: "Màng PET", group: null, spec: null, unit: null },
      ),
    ).toEqual([
      { field: "group", before: "film", after: null },
      { field: "spec", before: "12mic", after: null },
      { field: "unit", before: "roll", after: null },
    ]);
  });

  it("writes nothing when the detail fields stay", () => {
    expect(
      materialChanges(
        { name: "Màng PET", group: "film", spec: "12mic", unit: "roll" },
        { name: "Màng PET", group: "film", spec: "12mic", unit: "roll" },
      ),
    ).toEqual([]);
  });
});
