import { describe, expect, it } from "vitest";

import { purchaseOrderPdfModel } from "./purchase-pdf-model.ts";
import type { PurchaseOrderView } from "./types.ts";

const ORDER: PurchaseOrderView = {
  id: "po-1",
  code: "PO-2612-001",
  origin: "order",
  state: "ordered",
  salesOrderId: "o-1",
  salesOrderCode: "DH-2612-001",
  customer: { id: "c-1", name: "Khách Hàng Kiểm Thử" },
  supplier: { id: "sup-tt", code: "ANHTUNG", name: "Cơ sở in Thanh Tùng" },
  unit: "van_phat",
  invoiced: false,
  invoiceNumber: null,
  note: null,
  createdBy: "director",
  createdByName: "Giám đốc",
  orderType: "new_print",
  route: "in_house",
  designFileKey: null,
  createdAt: "2026-12-06T00:00:00.000Z",
  updatedAt: "2026-12-06T00:00:00.000Z",
  subtotal: 50_000_000,
  vat: 4_000_000,
  amount: 54_000_000,
  paid: 0,
  payable: 54_000_000,
  lines: [
    {
      id: "line-1",
      kind: "printed_film",
      materialId: "mat-pet",
      productId: "p-1",
      salesOrderLineId: "l-1",
      name: "PET 888 Phấn Thơm",
      fullName: "Màng PET in 888 phấn thơm K620 12mic",
      unit: "kg",
      quantity: 1000,
      received: 0,
      returned: 0,
      netReceived: 0,
      unitPrice: 50_000,
      lineAmount: 50_000_000,
    },
  ],
  receipts: [],
  actions: { edit: false, receive: false, close: false, cancel: false, return: false },
};

describe("purchaseOrderPdfModel", () => {
  it("reuses the stored subtotal, VAT and total with the supplier block", () => {
    const model = purchaseOrderPdfModel(ORDER);
    expect(model.filename).toBe("PO-2612-001-don-mua-hang.pdf");
    expect(model.orientation).toBe("A4-portrait");
    expect(model.infoRows.map((row) => `${row.label} ${row.value}`).join("\n")).toContain(
      "54.000.000 đ",
    );
    expect(model.rows[0]?.[0]).toContain("Màng PET in 888");
    expect(model.signRoles).toHaveLength(2);
    expect(model.appendix).toBeUndefined();
  });
});
