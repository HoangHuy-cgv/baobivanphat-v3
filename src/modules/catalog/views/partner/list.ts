import { PAYMENT_LABEL, LABEL } from "../labels.ts";
import { matchesQuery } from "../../../platform/public.ts";
import type { PartnerRow } from "../../model/partner.ts";

type PartnerListClass = "customer" | "supplier" | "partner" | "none";

export const PARTNER_LIST_LABEL: Record<
  Exclude<PartnerListClass, "none">,
  string
> = {
  customer: LABEL.customer,
  supplier: LABEL.supplier,
  partner: LABEL.partner,
};

export function partnerListClass(partner: PartnerRow): PartnerListClass {
  if (partner.customer && partner.supplier) return "partner";
  if (partner.customer) return "customer";
  if (partner.supplier) return "supplier";
  return "none";
}

export function partnerTermsLabel(
  partner: PartnerRow,
  redactSupplier = false,
): string {
  if (redactSupplier) {
    return partner.customer
      ? `Khách: ${PAYMENT_LABEL[partner.customer.paymentMode]}`
      : "—";
  }
  if (partner.customer && partner.supplier) {
    return `Khách: ${PAYMENT_LABEL[partner.customer.paymentMode]} / NCC: ${PAYMENT_LABEL[partner.supplier.paymentMode]}`;
  }
  if (partner.customer) return PAYMENT_LABEL[partner.customer.paymentMode];
  if (partner.supplier) return PAYMENT_LABEL[partner.supplier.paymentMode];
  return "—";
}

export function filterPartners(
  partners: PartnerRow[],
  query: string,
): PartnerRow[] {
  return partners.filter((partner) =>
    matchesQuery(query, [
      partner.name,
      partner.fullName,
      partner.code,
      partner.taxCode,
      partner.contactName,
      partner.contactPhone,
    ]),
  );
}
