export const SUPPLIER_KINDS = ["material", "silk"] as const;
export type SupplierKind = (typeof SUPPLIER_KINDS)[number];

export const SUPPLIER_TERMS = ["immediate", "credit"] as const;
export type SupplierTerm = (typeof SUPPLIER_TERMS)[number];

export type SupplierInput = {
  name: string;
  kind: SupplierKind;
  term: SupplierTerm;
};

export type SupplierRow = {
  id: string;
  code: string;
  name: string;
  kind: SupplierKind;
  term: SupplierTerm;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type SupplierErrorCode =
  | "invalid_name"
  | "invalid_supplier_kind"
  | "invalid_supplier_term"
  | "supplier_silk_needs_credit";

export class SupplierError extends Error {
  readonly code: SupplierErrorCode;

  constructor(code: SupplierErrorCode, message: string) {
    super(message);
    this.name = "SupplierError";
    this.code = code;
  }
}

export const NAME_LIMIT = 200;

export function isSupplierKind(value: unknown): value is SupplierKind {
  return value === "material" || value === "silk";
}

export function isSupplierTerm(value: unknown): value is SupplierTerm {
  return value === "immediate" || value === "credit";
}

export function parseSupplierInput(raw: unknown): SupplierInput {
  if (raw === null || typeof raw !== "object") {
    throw new SupplierError("invalid_name", "a supplier is an object");
  }
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (name === "" || name.length > NAME_LIMIT) {
    throw new SupplierError("invalid_name", `a supplier name is 1 to ${NAME_LIMIT} characters`);
  }
  const kind = record.kind;
  if (!isSupplierKind(kind)) {
    throw new SupplierError("invalid_supplier_kind", "a supplier kind is material or silk");
  }
  const term = record.term === undefined || record.term === null ? "immediate" : record.term;
  if (!isSupplierTerm(term)) {
    throw new SupplierError("invalid_supplier_term", "a supplier term is immediate or credit");
  }
  if (kind === "silk" && term !== "credit") {
    throw new SupplierError("supplier_silk_needs_credit", "a silk supplier is always credit");
  }
  return { name, kind, term };
}

export function supplierChanges(
  before: SupplierInput,
  after: SupplierInput,
): FieldChange[] {
  const changes: FieldChange[] = [];
  if (before.name !== after.name) {
    changes.push({ field: "name", before: before.name, after: after.name });
  }
  if (before.kind !== after.kind) {
    changes.push({ field: "kind", before: before.kind, after: after.kind });
  }
  if (before.term !== after.term) {
    changes.push({ field: "term", before: before.term, after: after.term });
  }
  return changes;
}
