import { describe, expect, it } from "vitest";

import { capitalizeWords, fmtVND, pdfFilenameFor } from "../../platform/public.ts";
import type { OrderView } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";
import { quotationPrintModel } from "./order-print.tsx";
import { orderSheetPdfModel, quotationPdfModel } from "./sales-pdf-model.ts";

const QUOTE: QuotationView = {
  id: "q-1",
  code: "BG-2612-001",
  customer: { id: "c-1", code: "KH01", name: "Khách Hàng Kiểm Thử", paymentMode: "prepaid" },
  salesperson: null,
  brand: null,
  productGroup: "laminated_pouch",
  printType: "rotogravure",
  hasCylinder: false,
  colorCount: 3,
  cylinderQuantity: 3,
  cylinderUnitPrice: 2_000_000,
  plateFee: 0,
  toolAmount: 6_000_000,
  designFileKey: null,
  note: null,
  state: "priced",
  effectiveState: "priced",
  rejectionReason: null,
  pricedAt: "2026-12-06T00:00:00.000Z",
  expiresAt: "2026-12-21T00:00:00.000Z",
  convertedOrderId: null,
  convertedOrderCode: null,
  createdAt: "2026-12-06T00:00:00.000Z",
  updatedAt: "2026-12-06T00:00:00.000Z",
  lines: [
    {
      id: "ql-1",
      productId: null,
      productName: "Túi màng ghép kiểm thử",
      quantityMicros: 2_000_000_000,
      quantity: 2000,
      moqMicros: 2_000_000_000,
      moq: 2000,
      unitPrice: 13_500,
      spec: {},
      convertedProductId: null,
    },
  ],
};

const ORDER: OrderView = {
  id: "o-1",
  code: "DH-2612-001",
  quotationId: "q-1",
  quotationCode: "BG-2612-001",
  customer: { id: "c-1", code: "KH01", name: "Khách Hàng Kiểm Thử", taxCode: "0312345678", contactPhone: "0901234567", shippingAddress: "123 Xa Lộ Hà Nội, TP.HCM" },
  salesperson: null,
  brand: null,
  paymentMode: "prepaid",
  vatRate: 8,
  productGroup: "laminated_pouch",
  printType: "rotogravure",
  route: "in_house",
  orderType: "new_print",
  designFileKey: null,
  state: "sale",
  createdAt: "2026-12-06T00:00:00.000Z",
  updatedAt: "2026-12-06T00:00:00.000Z",
  hasLiveChildren: false,
  invoiced: false,
  invoiceNumber: null,
  note: null,
  hasPendingPlateFee: false,
  tool: { cylinderQuantity: 3, cylinderUnitPrice: 2_000_000, plateFee: 0 },
  lines: [
    {
      id: "l-1",
      productId: "p-1",
      productCode: "SP-00001",
      productName: "Túi màng ghép kiểm thử",
      productGroup: "laminated_pouch",
      printType: "rotogravure",
      route: "in_house",
      quantity: 2000,
      quantityMicros: 2_000_000_000,
      unitPrice: 13_500,
      lineAmount: 27_000_000,
      deliveryDate: null,
      designFileKey: null,
      bomVersion: 1,
      ledger: { ordered: 2000, received: 0, produced: 2100, delivered: 0, settled: 2100, remaining: 2100 },
      lineFull: false,
    },
  ],
  goods: 27_000_000,
  toolAmount: 6_000_000,
  toolCharges: [],
  toolChargeAmount: 0,
  orderTotal: 35_640_000,
  settlementTotal: 37_098_000,
  amountToCollect: 37_098_000,
  orderPaid: 20_000_000,
  orderReceivable: 17_098_000,
  refundDue: 0,
  requiredDeposit: null,
  missingPrice: false,
  singleRoute: true,
  needsBrand: false,
  printed: true,
  full: false,
  completed: false,
};

const parseVnd = (text: string): number => Number(text.replace(/[^\d]/g, ""));

describe("pdfFilenameFor", () => {
  it("emits clean ASCII document-coded filenames for all eight sheets", () => {
    expect(pdfFilenameFor("quotation", "BG-2612-001")).toBe("BG-2612-001-bao-gia.pdf");
    expect(pdfFilenameFor("order", "DH-2612-001")).toBe("DH-2612-001-don-dat-hang.pdf");
    expect(pdfFilenameFor("contract", "DH-2612-001")).toBe("DH-2612-001-hop-dong-mua-ban.pdf");
    expect(pdfFilenameFor("production", "DH-2612-001")).toBe("DH-2612-001-lenh-san-xuat.pdf");
    expect(pdfFilenameFor("payment_request", "DH-2612-001")).toBe(
      "DH-2612-001-thong-bao-thanh-toan.pdf",
    );
    expect(pdfFilenameFor("delivery", "DH-2612-001")).toBe("DH-2612-001-phieu-xuat-kho.pdf");
    expect(pdfFilenameFor("settlement", "DH-2612-001")).toBe("DH-2612-001-bien-ban-doi-soat-cong-no.pdf");
    expect(pdfFilenameFor("purchase", "PO-2612-001")).toBe("PO-2612-001-don-mua-hang.pdf");
    for (const name of [
      pdfFilenameFor("quotation", "BG-2612-001"),
      pdfFilenameFor("order", "DH-2612-001"),
      pdfFilenameFor("contract", "DH-2612-001"),
    ]) {
      expect(name).toMatch(/^[\x00-\x7F]+$/);
    }
  });
});

describe("quotationPdfModel", () => {
  it("keeps the server-anchored micros grand and rows that sum exactly to the subtotal", () => {
    const built = quotationPrintModel(QUOTE);
    const model = quotationPdfModel(QUOTE);
    expect(model.filename).toBe("BG-2612-001-bao-gia.pdf");
    expect(model.totals[2]?.value).toBe(fmtVND(built.grand));
    expect(model.words).toContain(capitalizeWords(built.grand));
    const rowAmounts = model.rows.map((row) => parseVnd(row[5] ?? "0"));
    const subtotal = parseVnd(model.totals[0]?.value ?? "0");
    expect(rowAmounts.reduce((sum, amount) => sum + amount, 0)).toBe(subtotal);
    expect(model.rows.some((row) => row[1]?.includes("Trục in ống đồng 3 màu"))).toBe(true);
  });
});

describe("orderSheetPdfModel", () => {
  it("anchors booked sheets to orderTotal with rows summing to the subtotal", () => {
    for (const doc of ["order", "contract", "production"] as const) {
      const model = orderSheetPdfModel(doc, ORDER);
      expect(model.totals.at(-1)?.value).toBe(fmtVND(ORDER.orderTotal));
      const rowAmounts = model.rows.map((row) => parseVnd(row[row.length - 1] ?? "0"));
      const subtotal = parseVnd(model.totals[0]?.value ?? "0");
      expect(rowAmounts.reduce((sum, amount) => sum + amount, 0)).toBe(subtotal);
      expect(model.words).toContain(capitalizeWords(ORDER.orderTotal));
    }
  });

  it("anchors settled sheets to settlementTotal and prints the debt block", () => {
    for (const doc of ["payment_request", "settlement"] as const) {
      const model = orderSheetPdfModel(doc, ORDER);
      expect(model.totals.at(-1)?.value).toBe(fmtVND(ORDER.settlementTotal));
      const rowAmounts = model.rows.map((row) => parseVnd(row[row.length - 1] ?? "0"));
      const subtotal = parseVnd(model.totals[0]?.value ?? "0");
      expect(rowAmounts.reduce((sum, amount) => sum + amount, 0)).toBe(subtotal);
      expect(model.words).toContain(capitalizeWords(ORDER.settlementTotal));
    }
    const payment = orderSheetPdfModel("payment_request", ORDER);
    expect(payment.sections.flatMap((section) => section.bullets).join(" ")).toContain("Còn phải thu");
  });

  it("renders the delivery slip on A5 landscape with quantities and no money", () => {
    const model = orderSheetPdfModel("delivery", ORDER);
    expect(model.orientation).toBe("A5-landscape");
    expect(model.totals).toEqual([]);
    expect(model.words).toBe("");
    expect(model.rows[0]).toContain("Đủ chuẩn");
  });
});
