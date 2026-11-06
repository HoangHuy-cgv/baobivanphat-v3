import { displayName } from "./name.ts";

export const MATERIAL_GROUPS = [
  "film",
  "chemical",
  "accessory",
  "packaging",
  "scrap",
  "waste",
] as const;

export type MaterialGroup = (typeof MATERIAL_GROUPS)[number];

export const MATERIAL_UNITS = ["meter", "kg", "piece", "roll"] as const;

export type MaterialUnit = (typeof MATERIAL_UNITS)[number];

export type MaterialInput = {
  name: string;
  group?: MaterialGroup | null;
  spec?: string | null;
  unit?: MaterialUnit | null;
};

export type MaterialRow = {
  id: string;
  code: string;
  name: string;
  group: MaterialGroup | null;
  spec: string | null;
  unit: MaterialUnit | null;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type MaterialErrorCode =
  | "invalid_name"
  | "invalid_material_group"
  | "invalid_material_spec"
  | "invalid_material_unit";

export class MaterialError extends Error {
  readonly code: MaterialErrorCode;

  constructor(code: MaterialErrorCode, message: string) {
    super(message);
    this.name = "MaterialError";
    this.code = code;
  }
}

export const NAME_LIMIT = 200;
export const SPEC_LIMIT = 200;

function isGroup(value: string): value is MaterialGroup {
  return (MATERIAL_GROUPS as readonly string[]).includes(value);
}

function isUnit(value: string): value is MaterialUnit {
  return (MATERIAL_UNITS as readonly string[]).includes(value);
}

function parseGroup(value: unknown): MaterialGroup | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const group = value.trim();
  if (!isGroup(group)) {
    throw new MaterialError(
      "invalid_material_group",
      "a material group is one of the six codes",
    );
  }
  return group;
}

function parseSpec(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new MaterialError("invalid_material_spec", "a material spec is text");
  }
  const spec = displayName(value);
  if (spec === "") return null;
  if (spec.length > SPEC_LIMIT) {
    throw new MaterialError(
      "invalid_material_spec",
      `a material spec is at most ${SPEC_LIMIT} characters`,
    );
  }
  return spec;
}

function parseUnit(value: unknown): MaterialUnit | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const unit = value.trim();
  if (!isUnit(unit)) {
    throw new MaterialError(
      "invalid_material_unit",
      "a material unit is one of the four codes",
    );
  }
  return unit;
}

export function parseMaterialInput(raw: unknown): MaterialInput {
  if (raw === null || typeof raw !== "object") {
    throw new MaterialError("invalid_name", "a material is an object");
  }
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === "string" ? displayName(record.name) : "";
  if (name === "" || name.length > NAME_LIMIT) {
    throw new MaterialError("invalid_name", `a material name is 1 to ${NAME_LIMIT} characters`);
  }
  return {
    name,
    ...("group" in record ? { group: parseGroup(record.group) } : {}),
    ...("spec" in record ? { spec: parseSpec(record.spec) } : {}),
    ...("unit" in record ? { unit: parseUnit(record.unit) } : {}),
  };
}

export function materialChanges(
  before: MaterialInput,
  after: MaterialInput,
): FieldChange[] {
  const changes: FieldChange[] = [];
  const beforeGroup = before.group ?? null;
  const afterGroup = after.group ?? null;
  const beforeSpec = before.spec ?? null;
  const afterSpec = after.spec ?? null;
  const beforeUnit = before.unit ?? null;
  const afterUnit = after.unit ?? null;
  if (before.name !== after.name) {
    changes.push({ field: "name", before: before.name, after: after.name });
  }
  if (beforeGroup !== afterGroup) {
    changes.push({ field: "group", before: beforeGroup, after: afterGroup });
  }
  if (beforeSpec !== afterSpec) {
    changes.push({ field: "spec", before: beforeSpec, after: afterSpec });
  }
  if (beforeUnit !== afterUnit) {
    changes.push({ field: "unit", before: beforeUnit, after: afterUnit });
  }
  return changes;
}
