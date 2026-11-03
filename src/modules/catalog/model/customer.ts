export const PAYMENT_MODES = ["prepaid", "postpaid"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const CUSTOMER_STATUSES = ["active", "inactive"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export type CustomerInput = {
  name: string;
  paymentMode: PaymentMode;
  salespersonId: string | null;
};

export type CustomerRow = {
  id: string;
  code: string;
  name: string;
  paymentMode: PaymentMode;
  salespersonId: string | null;
  status: CustomerStatus;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type CustomerErrorCode =
  | "invalid_name"
  | "invalid_payment_mode"
  | "invalid_salesperson"
  | "payment_mode_one_way";

export class CustomerError extends Error {
  readonly code: CustomerErrorCode;

  constructor(code: CustomerErrorCode, message: string) {
    super(message);
    this.name = "CustomerError";
    this.code = code;
  }
}

export const NAME_LIMIT = 200;

export function isPaymentMode(value: unknown): value is PaymentMode {
  return value === "prepaid" || value === "postpaid";
}

export function parseCustomerInput(raw: unknown): CustomerInput {
  if (raw === null || typeof raw !== "object") {
    throw new CustomerError("invalid_name", "a customer is an object");
  }
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  if (name === "" || name.length > NAME_LIMIT) {
    throw new CustomerError("invalid_name", `a customer name is 1 to ${NAME_LIMIT} characters`);
  }
  if (!isPaymentMode(record.paymentMode)) {
    throw new CustomerError("invalid_payment_mode", "payment mode is prepaid or postpaid");
  }
  const rawSalesperson = record.salespersonId;
  if (
    rawSalesperson !== null &&
    rawSalesperson !== undefined &&
    (typeof rawSalesperson !== "string" || rawSalesperson.trim() === "")
  ) {
    throw new CustomerError("invalid_salesperson", "an assigned salesperson is an employee id or empty");
  }
  return {
    name,
    paymentMode: record.paymentMode,
    salespersonId: typeof rawSalesperson === "string" ? rawSalesperson : null,
  };
}

export function assertPaymentModeMove(before: PaymentMode, after: PaymentMode): void {
  if (before === "postpaid" && after === "prepaid") {
    throw new CustomerError(
      "payment_mode_one_way",
      "a postpaid customer never moves back to prepaid",
    );
  }
}

export function customerChanges(
  before: CustomerInput,
  after: CustomerInput,
): FieldChange[] {
  const changes: FieldChange[] = [];
  if (before.name !== after.name) {
    changes.push({ field: "name", before: before.name, after: after.name });
  }
  if (before.paymentMode !== after.paymentMode) {
    changes.push({
      field: "payment_mode",
      before: before.paymentMode,
      after: after.paymentMode,
    });
  }
  if (before.salespersonId !== after.salespersonId) {
    changes.push({
      field: "salesperson_id",
      before: before.salespersonId,
      after: after.salespersonId,
    });
  }
  return changes;
}

export function statusChange(from: CustomerStatus, to: CustomerStatus): FieldChange | null {
  if (from === to) return null;
  return { field: "status", before: from, after: to };
}
