import { displayName, legalName } from "./name.ts";

export const PAYMENT_MODES = ["prepaid", "postpaid"] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];

export const PARTNER_STATUSES = ["active", "inactive"] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];

export const PARTNER_ROLES = ["customer", "supplier"] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

export const SUPPLIER_KINDS = ["material", "silk"] as const;
export type SupplierKind = (typeof SUPPLIER_KINDS)[number];

export type CustomerRole = {
  paymentMode: PaymentMode;
  salespersonId: string | null;
};

export type SupplierRole = {
  paymentMode: PaymentMode;
  kind: SupplierKind;
};

export type PartnerInput = {
  name: string;
  fullName: string | null;
  taxCode: string | null;
  customer: CustomerRole | null;
  supplier: SupplierRole | null;
};

export type PartnerSnapshot = {
  name: string;
  fullName: string | null;
  taxCode: string | null;
  customer: CustomerRole | null;
  supplier: SupplierRole | null;
};

export type PartnerRow = PartnerSnapshot & {
  id: string;
  code: string;
  taxCode: string | null;
  status: PartnerStatus;
};

export type FieldChange = {
  field: string;
  before: string | null;
  after: string | null;
};

export type PartnerErrorCode =
  | "invalid_name"
  | "invalid_full_name"
  | "invalid_tax_code"
  | "invalid_roles"
  | "no_role"
  | "invalid_payment_mode"
  | "invalid_salesperson"
  | "invalid_supplier_kind"
  | "supplier_silk_needs_postpaid"
  | "both_roles_need_postpaid"
  | "payment_mode_one_way";

export class PartnerError extends Error {
  readonly code: PartnerErrorCode;

  constructor(code: PartnerErrorCode, message: string) {
    super(message);
    this.name = "PartnerError";
    this.code = code;
  }
}

export type FieldOwner = "customer" | "supplier" | "shared";

export type RoleActions = { customer: boolean; supplier: boolean };

export const NAME_LIMIT = 200;

export function isPaymentMode(value: unknown): value is PaymentMode {
  return value === "prepaid" || value === "postpaid";
}

export function isSupplierKind(value: unknown): value is SupplierKind {
  return value === "material" || value === "silk";
}

function parsePaymentMode(value: unknown): PaymentMode {
  if (value === undefined || value === null || value === "") return "prepaid";
  if (!isPaymentMode(value)) {
    throw new PartnerError("invalid_payment_mode", "payment mode is prepaid or postpaid");
  }
  return value;
}

function parseSalesperson(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.trim() === "") {
    throw new PartnerError("invalid_salesperson", "an assigned salesperson is an employee id or empty");
  }
  return value;
}

function parseFullName(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new PartnerError("invalid_full_name", "a full name is text or empty");
  }
  const trimmed = legalName(value);
  if (trimmed.length > NAME_LIMIT) {
    throw new PartnerError("invalid_full_name", `a partner full name is at most ${NAME_LIMIT} characters`);
  }
  return trimmed === "" ? null : trimmed;
}

function parseTaxCode(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    throw new PartnerError("invalid_tax_code", "a tax code is text or empty");
  }
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function parseRoles(value: unknown): PartnerRole[] {
  if (!Array.isArray(value)) {
    throw new PartnerError("invalid_roles", "roles is an array of customer and supplier");
  }
  const roles: PartnerRole[] = [];
  for (const entry of value) {
    if (entry !== "customer" && entry !== "supplier") {
      throw new PartnerError("invalid_roles", `${String(entry)} is not a partner role`);
    }
    if (!roles.includes(entry)) roles.push(entry);
  }
  if (roles.length === 0) {
    throw new PartnerError("no_role", "a partner holds at least one role");
  }
  return roles;
}

export function parsePartnerInput(raw: unknown): PartnerInput {
  if (raw === null || typeof raw !== "object") {
    throw new PartnerError("invalid_name", "a partner is an object");
  }
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === "string" ? displayName(record.name) : "";
  if (name === "" || name.length > NAME_LIMIT) {
    throw new PartnerError("invalid_name", `a partner name is 1 to ${NAME_LIMIT} characters`);
  }
  const fullName = parseFullName(record.fullName);
  const taxCode = parseTaxCode(record.taxCode);
  const roles = parseRoles(record.roles);
  let customer: CustomerRole | null = null;
  let supplier: SupplierRole | null = null;
  if (roles.includes("customer")) {
    customer = {
      paymentMode: parsePaymentMode(record.customerPaymentMode),
      salespersonId: parseSalesperson(record.salespersonId),
    };
  }
  if (roles.includes("supplier")) {
    const kind = record.supplierKind;
    if (!isSupplierKind(kind)) {
      throw new PartnerError("invalid_supplier_kind", "a supplier kind is material or silk");
    }
    const paymentMode = parsePaymentMode(record.supplierPaymentMode);
    if (kind === "silk" && paymentMode !== "postpaid") {
      throw new PartnerError("supplier_silk_needs_postpaid", "a silk supplier is always postpaid");
    }
    supplier = { kind, paymentMode };
  }
  if (
    customer !== null &&
    supplier !== null &&
    (customer.paymentMode !== "postpaid" || supplier.paymentMode !== "postpaid")
  ) {
    throw new PartnerError(
      "both_roles_need_postpaid",
      "a partner with both roles is postpaid on both",
    );
  }
  return { name, fullName, taxCode, customer, supplier };
}

export function assertCustomerPaymentModeMove(
  before: PaymentMode | null,
  after: PaymentMode | null,
): void {
  if (before === "postpaid" && after === "prepaid") {
    throw new PartnerError(
      "payment_mode_one_way",
      "a postpaid customer role never moves back to prepaid",
    );
  }
}

export function rolesOf(partner: { customer: unknown; supplier: unknown }): PartnerRole[] {
  const roles: PartnerRole[] = [];
  if (partner.customer !== null) roles.push("customer");
  if (partner.supplier !== null) roles.push("supplier");
  return roles;
}

function holdsRoleAction(role: PartnerRole, actions: RoleActions): boolean {
  return role === "customer" ? actions.customer : actions.supplier;
}

export function holdsAnyRoleAction(
  roles: readonly PartnerRole[],
  actions: RoleActions,
): boolean {
  return roles.some((role) => holdsRoleAction(role, actions));
}

export function holdsEveryRoleAction(
  roles: readonly PartnerRole[],
  actions: RoleActions,
): boolean {
  return roles.length > 0 && roles.every((role) => holdsRoleAction(role, actions));
}

export function fieldOwner(field: string): FieldOwner {
  if (field === "customer" || field === "customer_payment_mode" || field === "salesperson_id") {
    return "customer";
  }
  if (field === "supplier" || field === "supplier_kind" || field === "supplier_payment_mode") {
    return "supplier";
  }
  return "shared";
}

export function refusedChanges(
  changes: readonly FieldChange[],
  actions: RoleActions,
): FieldChange[] {
  return changes.filter((change) => {
    const owner = fieldOwner(change.field);
    if (owner === "customer") return !actions.customer;
    if (owner === "supplier") return !actions.supplier;
    return false;
  });
}

function roleChange(role: PartnerRole, before: boolean, after: boolean): FieldChange | null {
  if (before === after) return null;
  return { field: role, before: before ? role : null, after: after ? role : null };
}

export function partnerChanges(
  before: PartnerSnapshot,
  after: PartnerInput,
): FieldChange[] {
  const changes: FieldChange[] = [];
  if (before.name !== after.name) {
    changes.push({ field: "name", before: before.name, after: after.name });
  }
  if (before.fullName !== after.fullName) {
    changes.push({ field: "full_name", before: before.fullName, after: after.fullName });
  }
  if (before.taxCode !== after.taxCode) {
    changes.push({ field: "tax_code", before: before.taxCode, after: after.taxCode });
  }
  const customerChange = roleChange("customer", before.customer !== null, after.customer !== null);
  if (customerChange) changes.push(customerChange);
  if (before.customer !== null && after.customer !== null) {
    if (before.customer.paymentMode !== after.customer.paymentMode) {
      changes.push({
        field: "customer_payment_mode",
        before: before.customer.paymentMode,
        after: after.customer.paymentMode,
      });
    }
    if (before.customer.salespersonId !== after.customer.salespersonId) {
      changes.push({
        field: "salesperson_id",
        before: before.customer.salespersonId,
        after: after.customer.salespersonId,
      });
    }
  }
  const supplierChange = roleChange("supplier", before.supplier !== null, after.supplier !== null);
  if (supplierChange) changes.push(supplierChange);
  if (before.supplier !== null && after.supplier !== null) {
    if (before.supplier.kind !== after.supplier.kind) {
      changes.push({
        field: "supplier_kind",
        before: before.supplier.kind,
        after: after.supplier.kind,
      });
    }
    if (before.supplier.paymentMode !== after.supplier.paymentMode) {
      changes.push({
        field: "supplier_payment_mode",
        before: before.supplier.paymentMode,
        after: after.supplier.paymentMode,
      });
    }
  }
  return changes;
}

export function statusChange(from: PartnerStatus, to: PartnerStatus): FieldChange | null {
  if (from === to) return null;
  return { field: "status", before: from, after: to };
}

export function partnerLegalName(partner: { name: string; fullName: string | null }): string {
  return partner.fullName?.trim() || partner.name;
}
