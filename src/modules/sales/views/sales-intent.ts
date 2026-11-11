export type SalesIntent = {
  intent: string;
  method: string;
  path: (id: string) => string;
  body?: (form: FormData) => string | undefined;
  historyBase?: string;
};

export type SalesIntentTable = Record<string, SalesIntent>;

function jsonField(form: FormData, name: string, fallback: unknown): unknown {
  const raw = form.get(name);
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export const salesIntents: SalesIntentTable = {
  create: {
    intent: "create",
    method: "POST",
    path: () => "/api/sales/orders",
    body: (form) =>
      JSON.stringify({
        customerId: String(form.get("customerId") ?? ""),
        brand: String(form.get("brand") ?? ""),
        orderType: String(form.get("orderType") ?? ""),
        designFileKey: String(form.get("designFileKey") ?? ""),
        cylinderQuantity: form.get("cylinderQuantity") ?? 0,
        cylinderUnitPrice: form.get("cylinderUnitPrice") ?? 0,
        plateFee: form.get("plateFee") ?? 0,
        note: String(form.get("note") ?? ""),
        lines: jsonField(form, "lines", []),
      }),
  },
  edit: {
    intent: "edit",
    method: "PATCH",
    path: (id) => `/api/sales/orders/${id}`,
    historyBase: "/api/sales/orders",
    body: (form) =>
      JSON.stringify({
        reason: String(form.get("reason") ?? ""),
        customerId: String(form.get("customerId") ?? ""),
        brand: form.get("brand"),
        orderType: form.get("orderType"),
        designFileKey: form.get("designFileKey"),
        ...(form.has("cylinderQuantity") ? { cylinderQuantity: form.get("cylinderQuantity") } : {}),
        ...(form.has("cylinderUnitPrice") ? { cylinderUnitPrice: form.get("cylinderUnitPrice") } : {}),
        ...(form.has("plateFee") ? { plateFee: form.get("plateFee") } : {}),
        note: form.get("note"),
        lines: form.get("lines") === null ? undefined : jsonField(form, "lines", []),
      }),
  },
  confirm: {
    intent: "confirm",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/confirm`,
  },
  route: {
    intent: "route",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/route`,
    historyBase: "/api/sales/orders",
    body: (form) => JSON.stringify({ route: String(form.get("route") ?? "") }),
  },
  invoiced: {
    intent: "invoiced",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/invoiced`,
    body: (form) => JSON.stringify({ invoiced: form.get("invoiced") === "true" }),
  },
  "cancel-draft": {
    intent: "cancel-draft",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/cancel-draft`,
  },
  cancel: {
    intent: "cancel",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/cancel`,
    body: (form) => JSON.stringify({ reason: String(form.get("reason") ?? "") }),
  },
  design: {
    intent: "design",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/design-file`,
    historyBase: "/api/sales/orders",
    body: (form) => JSON.stringify({ key: String(form.get("key") ?? "") }),
  },
  "note-purchase": {
    intent: "note-purchase",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/note-purchase`,
  },
  "record-pt": {
    intent: "record-pt",
    method: "POST",
    path: () => "/api/money/vouchers",
    body: (form) =>
      JSON.stringify({
        partnerId: String(form.get("partnerId") ?? ""),
        orderId: String(form.get("orderId") ?? ""),
        account: String(form.get("account") ?? "cash"),
        amount: String(form.get("amount") ?? ""),
        note: String(form.get("note") ?? ""),
      }),
  },
  "approve-pt": {
    intent: "approve-pt",
    method: "POST",
    path: (voucherId) => `/api/money/vouchers/${voucherId}/approve`,
  },
  "cancel-pt": {
    intent: "cancel-pt",
    method: "POST",
    path: (voucherId) => `/api/money/vouchers/${voucherId}/cancel`,
    body: (form) => JSON.stringify({ reason: String(form.get("reason") ?? "") }),
  },
  "allocate-pt": {
    intent: "allocate-pt",
    method: "POST",
    path: (voucherId) => `/api/money/vouchers/${voucherId}/allocate`,
    body: (form) =>
      JSON.stringify({
        orderId: String(form.get("orderId") ?? ""),
        allocatedAmount: String(form.get("allocatedAmount") ?? ""),
      }),
  },
  "unlink-pt": {
    intent: "unlink-pt",
    method: "POST",
    path: (lineId) => `/api/money/voucher-lines/${lineId}/unlink`,
    body: (form) => JSON.stringify({ reason: String(form.get("reason") ?? "") }),
  },

  "create-quote": {
    intent: "create-quote",
    method: "POST",
    path: () => "/api/sales/quotations",
    body: (form) => String(form.get("payload") ?? "{}"),
  },
  "update-quote": {
    intent: "update-quote",
    method: "PATCH",
    path: (id) => `/api/sales/quotations/${id}`,
    historyBase: "/api/sales/quotations",
    body: (form) => String(form.get("payload") ?? "{}"),
  },
  "price-quote": {
    intent: "price-quote",
    method: "POST",
    path: (id) => `/api/sales/quotations/${id}/price`,
    historyBase: "/api/sales/quotations",
    body: (form) => String(form.get("payload") ?? "{}"),
  },
  "reject-quote": {
    intent: "reject-quote",
    method: "POST",
    path: (id) => `/api/sales/quotations/${id}/reject`,
    body: (form) => JSON.stringify({ reason: String(form.get("reason") ?? "") }),
  },
  "cancel-quote": {
    intent: "cancel-quote",
    method: "POST",
    path: (id) => `/api/sales/quotations/${id}/cancel`,
    body: (form) => JSON.stringify({ reason: String(form.get("reason") ?? "") }),
  },
  "convert-quote": {
    intent: "convert-quote",
    method: "POST",
    path: (id) => `/api/sales/quotations/${id}/convert`,
    body: (form) => String(form.get("payload") ?? "{}"),
  },
};
