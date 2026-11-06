import { displayName } from "./name.ts";

export type MaterialInput = {
  name: string;
};

export type MaterialRow = {
  id: string;
  code: string;
  name: string;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type MaterialErrorCode = "invalid_name";

export class MaterialError extends Error {
  readonly code: MaterialErrorCode;

  constructor(code: MaterialErrorCode, message: string) {
    super(message);
    this.name = "MaterialError";
    this.code = code;
  }
}

export const NAME_LIMIT = 200;

export function parseMaterialInput(raw: unknown): MaterialInput {
  if (raw === null || typeof raw !== "object") {
    throw new MaterialError("invalid_name", "a material is an object");
  }
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === "string" ? displayName(record.name) : "";
  if (name === "" || name.length > NAME_LIMIT) {
    throw new MaterialError("invalid_name", `a material name is 1 to ${NAME_LIMIT} characters`);
  }
  return { name };
}

export function materialChanges(
  before: MaterialInput,
  after: MaterialInput,
): FieldChange[] {
  if (before.name === after.name) return [];
  return [{ field: "name", before: before.name, after: after.name }];
}
