import type { CatalogIntentTable } from "../catalog-intent.ts";

const STRUCTURED_ATTRS = [
  "widthMm",
  "thicknessMic",
  "kind",
  "packKg",
  "mixNote",
  "sizeMm",
  "colour",
  "lengthMm",
  "heightMm",
  "ply",
] as const;

function materialPayload(form: FormData): string {
  const payload: Record<string, unknown> = {
    name: String(form.get("name") ?? ""),
    fullName: String(form.get("fullName") ?? ""),
    group: String(form.get("group") ?? ""),
    spec: String(form.get("spec") ?? ""),
    unit: String(form.get("unit") ?? ""),
  };
  for (const key of STRUCTURED_ATTRS) {
    const raw = form.get(key);
    payload[key] = raw === null ? "" : String(raw);
  }
  return JSON.stringify(payload);
}

export const materialIntents: CatalogIntentTable = {
  create_material: {
    method: "POST",
    path: () => "/api/catalog/materials",
    historyBase: "/api/catalog/materials",
    body: materialPayload,
  },
  update_material: {
    method: "PATCH",
    path: (id) => `/api/catalog/materials/${id}`,
    historyBase: "/api/catalog/materials",
    body: materialPayload,
  },
};
