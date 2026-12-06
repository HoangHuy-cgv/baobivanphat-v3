import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  PurchaseOrderPrintSheet,
  shouldIncludePurchaseImagePage,
} from "./purchase-print.tsx";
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

describe("PurchaseOrderPrintSheet", () => {
  it("shows stored totals and the supplier name", () => {
    const html = renderToStaticMarkup(<PurchaseOrderPrintSheet order={ORDER} />);
    expect(html).toContain("ĐƠN MUA HÀNG");
    expect(html).toContain("Cơ sở in Thanh Tùng");
    expect(html).toContain("50.000.000");
    expect(html).toContain("54.000.000");
  });

  it("reserves the image appendix for artwork-specific lines with a design key", () => {
    expect(shouldIncludePurchaseImagePage(ORDER)).toBe(false);
    expect(
      shouldIncludePurchaseImagePage({ ...ORDER, designFileKey: "design-file-abc" }),
    ).toBe(true);
    const stock = {
      ...ORDER,
      designFileKey: "design-file-abc",
      lines: [{ ...ORDER.lines[0]!, kind: "accessory" as const }],
    };
    expect(shouldIncludePurchaseImagePage(stock)).toBe(false);
  });
});
