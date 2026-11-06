export type SalesIntent = {
  intent: string;
  method: string;
  path: (id: string) => string;
  body?: (form: FormData) => string | undefined;
  historyBase?: string;
};

export type SalesIntentTable = Record<string, SalesIntent>;

function linesOf(form: FormData): unknown[] {
  const raw = String(form.get("lines") ?? "[]");
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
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
        lines: linesOf(form),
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
        brand: form.get("brand"),
        lines: form.get("lines") === null ? undefined : linesOf(form),
      }),
  },
  send: {
    intent: "send",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/send`,
  },
  price: {
    intent: "price",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/price`,
    historyBase: "/api/sales/orders",
    body: (form) =>
      JSON.stringify({
        lineId: String(form.get("lineId") ?? ""),
        unitPrice: String(form.get("unitPrice") ?? ""),
        reason: String(form.get("reason") ?? ""),
      }),
  },
  confirm: {
    intent: "confirm",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/confirm`,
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
  },
  design: {
    intent: "design",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/design-file`,
    historyBase: "/api/sales/orders",
    body: (form) => JSON.stringify({ key: String(form.get("key") ?? "") }),
  },
  lock: {
    intent: "lock",
    method: "POST",
    path: (id) => `/api/sales/lines/${id}/lock`,
    body: (form) => JSON.stringify({ quantity: String(form.get("quantity") ?? "") }),
  },
  "note-purchase": {
    intent: "note-purchase",
    method: "POST",
    path: (id) => `/api/sales/orders/${id}/note-purchase`,
  },
};
