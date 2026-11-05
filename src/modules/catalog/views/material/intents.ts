import type { CatalogIntentTable } from "../catalog-intent.ts";

function materialPayload(form: FormData): string {
  return JSON.stringify({ name: String(form.get("name") ?? "") });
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
