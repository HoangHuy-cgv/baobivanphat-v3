import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { lineGoodsFromMicros, settlementTotal } from "../model/order.ts";
import type { OrderView } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";
import {
  ContractPrintSheet,
  OrderPrintSheet,
  QuotationPrintSheet,
  quotationPrintModel,
  StationPrintSheet,
} from "./order-print.tsx";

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

describe("QuotationPrintSheet", () => {
  it("shows the code, VAT-inclusive grand and amount in words", () => {
    const html = renderToStaticMarkup(<QuotationPrintSheet quote={QUOTE} />);
    expect(html).toContain("BẢNG BÁO GIÁ");
    expect(html).toContain("BG-2612-001");
    expect(html).toContain("35.640.000");
    expect(html).toContain("Ba mươi lăm triệu sáu trăm bốn mươi nghìn đồng.");
  });

  it("uses the custom terms and shaft-aware schedule for custom groups", () => {
    const model = quotationPrintModel(QUOTE);
    expect(model.readyMade).toBe(false);
    expect(model.payments[0]?.detail).toContain("100% tiền trục");
    const html = renderToStaticMarkup(<QuotationPrintSheet quote={QUOTE} />);
    expect(html).toContain("khắc trục in ống đồng");
  });
});

describe("OrderPrintSheet and ContractPrintSheet", () => {
  it("prints booked server totals, never a recomputed VAT", () => {
    const html = renderToStaticMarkup(<OrderPrintSheet order={ORDER} />);
    expect(html).toContain("ĐƠN ĐẶT HÀNG");
    expect(html).toContain("DH-2612-001");
    expect(html).toContain("33.000.000");
    expect(html).toContain("2.640.000");
    expect(html).toContain("35.640.000");
  });

  it("prints the contract with both parties and five terms", () => {
    const html = renderToStaticMarkup(<ContractPrintSheet order={ORDER} />);
    expect(html).toContain("HỢP ĐỒNG MUA BÁN");
    expect(html).toContain("HĐ-DH-2612-001");
    expect(html).toContain("BÊN B: BÊN MUA");
    expect(html).toContain("Bản quyền &amp; Hiệu lực");
    expect(html).toContain("35.640.000");
  });
});

describe("print reconciliation (rows sum to the printed subtotal)", () => {
  it("prints the cylinder fee as its own quotation row", () => {
    const model = quotationPrintModel(QUOTE);
    expect(model.lines.some((l) => l.name === "Trục in ống đồng 3 màu")).toBe(true);
    const rows = model.lines.reduce((sum, l) => sum + (l.amount ?? 0), 0);
    expect(rows).toBe(33_000_000);
    expect(model.goods + model.tool).toBe(rows);
    const html = renderToStaticMarkup(<QuotationPrintSheet quote={QUOTE} />);
    expect(html).toContain("Trục in ống đồng 3 màu");
    expect(html).toContain("33.000.000");
  });

  it("prints quotation item specs from the line spec", () => {
    const specQuote: QuotationView = {
      ...QUOTE,
      lines: [
        {
          ...QUOTE.lines[0]!,
          spec: {
            lengthMm: "220",
            widthMm: "150",
            thicknessMic: "80",
            bottomGussetMm: "40",
            sideGussetMm: "",
            materialSpec: "PET / MPET / PE Sữa",
            pouchStyle: "stand_up_pouch",
            sealType: "none",
            closure: "open",
            spoutMm: "",
            features: [],
            handleType: "none",
            cutPitchMm: "",
            webWidthMm: "",
            finishedWidthMm: "",
          },
        },
      ],
    };
    const model = quotationPrintModel(specQuote);
    expect(model.lines[0]?.specs.length).toBeGreaterThan(0);
    const html = renderToStaticMarkup(<QuotationPrintSheet quote={specQuote} />);
    expect(html).toContain("220 × 150");
    expect(html).toContain("Chất liệu: PET / MPET / PE Sữa");
  });

  it("keeps decimal kg quantities on the domain micros amount (no 1-đồng drift)", () => {
    const microOrder: OrderView = {
      ...ORDER,
      lines: [
        {
          ...ORDER.lines[0]!,
          quantity: 100.067,
          quantityMicros: 100_067_000,
          unitPrice: 18_500,
          lineAmount: 1_851_240,
          ledger: { ...ORDER.lines[0]!.ledger, settled: 100.067 },
        },
      ],
      goods: 1_851_240,
      orderTotal: 8_479_339,
      settlementTotal: 8_479_339,
      amountToCollect: 8_479_339,
      orderReceivable: 8_479_339,
    };
    const expected = lineGoodsFromMicros(100_067_000, 18_500);
    expect(expected).toBe(1_851_240);
    const html = renderToStaticMarkup(<OrderPrintSheet order={microOrder} />);
    expect(html).toContain("1.851.240");
    expect(html).toContain("8.479.339");
  });

  it("prints the customer tax code, phone and shipping address on order and contract", () => {
    const orderHtml = renderToStaticMarkup(<OrderPrintSheet order={ORDER} />);
    expect(orderHtml).toContain("0312345678");
    expect(orderHtml).toContain("0901234567");
    expect(orderHtml).toContain("123 Xa Lộ Hà Nội");
    const contractHtml = renderToStaticMarkup(<ContractPrintSheet order={ORDER} />);
    expect(contractHtml).toContain("0312345678");
    expect(contractHtml).toContain("0901234567");
    expect(contractHtml).toContain("123 Xa Lộ Hà Nội");
  });

  it("settles the payment notice on domain line amounts with the tool row included", () => {
    const html = renderToStaticMarkup(<StationPrintSheet doc="payment_request" order={ORDER} />);
    expect(html).toContain("Trục in ống đồng 3 màu");
    expect(html).toContain("37.098.000");
  });
});

describe("StationPrintSheet", () => {
  it("matches the domain settlement total on the payment notice", () => {
    const expected = settlementTotal(
      ORDER.lines.map((l) => ({ quantity: l.ledger.settled, unitPrice: l.unitPrice ?? 0 })),
      ORDER.toolAmount + ORDER.toolChargeAmount,
    );
    expect(expected).toBe(ORDER.settlementTotal);
    const html = renderToStaticMarkup(<StationPrintSheet doc="payment_request" order={ORDER} />);
    expect(html).toContain("THÔNG BÁO THANH TOÁN");
    expect(html).toContain("37.098.000");
    expect(html).toContain("20.000.000");
    expect(html).toContain("17.098.000");
  });

  it("renders the production order, delivery slip and debt statement", () => {
    expect(renderToStaticMarkup(<StationPrintSheet doc="production" order={ORDER} />)).toContain(
      "LỆNH SẢN XUẤT",
    );
    const delivery = renderToStaticMarkup(<StationPrintSheet doc="delivery" order={ORDER} />);
    expect(delivery).toContain("PHIẾU XUẤT KHO");
    expect(delivery).toContain("THỦ KHO XUẤT");
    const settlement = renderToStaticMarkup(
      <StationPrintSheet doc="settlement" order={ORDER} />,
    );
    expect(settlement).toContain("BIÊN BẢN ĐỐI SOÁT CÔNG NỢ");
    expect(settlement).toContain("Còn phải thu:");
  });
});
