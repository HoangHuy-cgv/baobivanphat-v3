import type { CatalogIntentTable } from "../catalog-intent.ts";

function partnerPayload(form: FormData): string {
  const roles = form.getAll("roles").map(String);
  const fullNameRaw = form.get("fullName");
  const payload: Record<string, unknown> = {
    name: String(form.get("name") ?? ""),
    fullName: fullNameRaw === null ? undefined : String(fullNameRaw),
    taxCode: String(form.get("taxCode") ?? ""),
    roles,
  };
  if (roles.includes("customer")) {
    payload.customerPaymentMode = String(form.get("customerPaymentMode") ?? "");
    payload.salespersonId = String(form.get("salespersonId") ?? "");
    const brandsRaw = form.get("brands");
    if (brandsRaw !== null) payload.brands = String(brandsRaw);
  }
  if (roles.includes("supplier")) {
    payload.supplierKind = String(form.get("supplierKind") ?? "");
    payload.supplierPaymentMode = String(form.get("supplierPaymentMode") ?? "");
  }
  return JSON.stringify(payload);
}

export const partnerIntents: CatalogIntentTable = {
  create_partner: {
    method: "POST",
    path: () => "/api/catalog/partners",
    historyBase: "/api/catalog/partners",
    body: partnerPayload,
  },
  update_partner: {
    method: "PATCH",
    path: (id) => `/api/catalog/partners/${id}`,
    historyBase: "/api/catalog/partners",
    body: partnerPayload,
  },
  deactivate_partner: {
    method: "POST",
    path: (id) => `/api/catalog/partners/${id}/deactivate`,
    historyBase: "/api/catalog/partners",
  },
};
