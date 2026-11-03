export type ChangeEntry = {
  entity: string;
  entityId: string;
  field: string;
  before: string | null;
  after: string | null;
  reason?: string | null;
};

export type ChangeLogErrorCode = "empty_entity" | "empty_entity_id" | "empty_field";

export class ChangeLogError extends Error {
  readonly code: ChangeLogErrorCode;

  constructor(code: ChangeLogErrorCode, message: string) {
    super(message);
    this.name = "ChangeLogError";
    this.code = code;
  }
}

function required(value: unknown, code: ChangeLogErrorCode, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ChangeLogError(code, `a change row needs a non-empty ${label}`);
  }
  return value.trim();
}

function optionalText(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new ChangeLogError("empty_field", `${label} is text or empty`);
  }
  return value;
}

export function assertChangeEntry(entry: ChangeEntry): Required<ChangeEntry> {
  if (entry === null || typeof entry !== "object") {
    throw new ChangeLogError("empty_entity", "a change row is an object");
  }
  return {
    entity: required(entry.entity, "empty_entity", "entity"),
    entityId: required(entry.entityId, "empty_entity_id", "entity id"),
    field: required(entry.field, "empty_field", "field"),
    before: optionalText(entry.before, "the value before"),
    after: optionalText(entry.after, "the value after"),
    reason: optionalText(entry.reason, "the reason"),
  };
}

export function isEdit(entry: Pick<ChangeEntry, "before" | "after">): boolean {
  return entry.before !== entry.after;
}
