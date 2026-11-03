import { PAYMENT_MODES, type PaymentMode } from "./customer.ts";

export type { PaymentMode };
export { PAYMENT_MODES };

export const SUPPLIER_KINDS = ["material", "silk"] as const;
export type SupplierKind = (typeof SUPPLIER_KINDS)[number];

export type SupplierInput = {
  name: string;
  kind: SupplierKind;
  paymentMode: PaymentMode;
};

export type SupplierRow = {
  id: string;
  code: string;
  name: string;
  kind: SupplierKind;
  paymentMode: PaymentMode;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type SupplierErrorCode =
  | "invalid_name"
  | "invalid_payment_mode"
  | "invalid_supplier_kind"
  | "supplier_silk_needs_postpaid";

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

export function isPaymentMode(value: unknown): value is PaymentMode {
  return value === "prepaid" || value === "postpaid";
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
  const paymentMode =
    record.paymentMode === undefined || record.paymentMode === null || record.paymentMode === ""
      ? "prepaid"
      : record.paymentMode;
  if (!isPaymentMode(paymentMode)) {
    throw new SupplierError("invalid_payment_mode", "payment mode is prepaid or postpaid");
  }
  if (kind === "silk" && paymentMode !== "postpaid") {
    throw new SupplierError("supplier_silk_needs_postpaid", "a silk supplier is always postpaid");
  }
  return { name, kind, paymentMode };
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
  if (before.paymentMode !== after.paymentMode) {
    changes.push({
      field: "payment_mode",
      before: before.paymentMode,
      after: after.paymentMode,
    });
  }
  return changes;
}
