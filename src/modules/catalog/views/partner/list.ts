import { PAYMENT_LABEL, LABEL } from "../labels.ts";
import type { PartnerRow } from "../../model/partner.ts";

export type PartnerListClass = "customer" | "supplier" | "partner" | "none";

export const PARTNER_LIST_LABEL: Record<Exclude<PartnerListClass, "none">, string> = {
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

export function partnerTermsLabel(partner: PartnerRow): string {
  if (partner.customer && partner.supplier) return PAYMENT_LABEL.postpaid;
  if (partner.customer) return PAYMENT_LABEL[partner.customer.paymentMode];
  if (partner.supplier) return PAYMENT_LABEL[partner.supplier.paymentMode];
  return "—";
}

export function filterPartners(partners: PartnerRow[], query: string): PartnerRow[] {
  const q = query.trim().toLowerCase();
  if (q === "") return partners;
  return partners.filter(
    (partner) =>
      partner.name.toLowerCase().includes(q) ||
      (partner.fullName !== null &&
        partner.fullName !== undefined &&
        partner.fullName.toLowerCase().includes(q)) ||
      partner.code.toLowerCase().includes(q) ||
      (partner.taxCode !== null && partner.taxCode.toLowerCase().includes(q)),
  );
}
