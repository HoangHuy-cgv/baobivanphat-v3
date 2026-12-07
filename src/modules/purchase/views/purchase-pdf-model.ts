import { labelFor } from "../../../labels/index.ts";
import {
  formatDocumentDate,
  pdfFilenameFor,
  type PdfSheetSpec,
} from "../../platform/public.ts";
import { designFileUrl } from "../../sales/public.ts";
import { formatMoney, formatNumber } from "./format.ts";
import type { PrintJobLineView, PrintJobView, PurchaseOrderView } from "./types.ts";

/** Determine whether a purchase order PDF should append a design artwork appendix page. */
export const shouldIncludePurchaseImagePage = (order: PurchaseOrderView): boolean =>
  order.lines.some((l) => l.kind === "printed_film" || l.kind === "pouch") &&
  order.designFileKey !== null;

function silkUnitOf(line: PrintJobLineView): string {
  return labelFor("product_group_unit", line.unit === "kg" ? "single_film_pouch" : "tui_ngcs");
}

/** Build the Typst sheet spec for Sheet 8 (Đơn mua hàng). */
export const purchaseOrderPdfSpec = (order: PurchaseOrderView): PdfSheetSpec => {
  const date = formatDocumentDate(order.createdAt);
  return {
    filename: pdfFilenameFor("purchase", order.code),
    pageSetup: "a4-portrait",
    title: "ĐƠN MUA HÀNG",
    subtitleSpans: [
      { text: "Nhà cung cấp: " },
      { text: order.supplier.name, bold: true },
      { text: "   |   Ngày đặt: " },
      { text: date, bold: true },
    ],
    showWatermark: true,
    showLetterhead: true,
    infoBlocks: [
      {
        kind: "kv",
        rows: [
          { label: "Nhà cung cấp:", value: order.supplier.name, boldValue: true },
          { label: "Số đơn mua:", value: order.code },
          { label: "Tiền hàng (chưa VAT):", value: formatMoney(order.subtotal), boldValue: true },
          { label: "VAT (8%):", value: formatMoney(order.vat), boldValue: true },
          { label: "Tổng cộng:", value: formatMoney(order.amount), boldValue: true },
          ...(order.note ? [{ label: "Ghi chú:", value: order.note }] : []),
        ],
      },
    ],
    table: {
      columns: [
        { header: "Tên hàng", widthPct: 49, align: "left" },
        { header: "Số lượng", widthPct: 17, align: "right" },
        { header: "Đơn vị", widthPct: 14, align: "left" },
        { header: "Thành tiền", widthPct: 20, align: "right" },
      ],
      rows: order.lines.map((line) => [
        line.fullName ?? line.name,
        formatNumber(line.quantity),
        labelFor("unit", line.unit),
        formatMoney(line.lineAmount),
      ]),
    },
    signatures: {
      layout: "columns",
      items: [
        { role: "ĐẠI DIỆN BÊN MUA", hint: "(Ký, ghi rõ họ tên & đóng dấu)" },
        { role: "ĐẠI DIỆN NHÀ CUNG CẤP", hint: "(Ký, ghi rõ họ tên & đóng dấu)" },
      ],
    },
    appendix:
      shouldIncludePurchaseImagePage(order) && order.designFileKey
        ? {
            title: "PHỤ LỤC: HÌNH ẢNH THIẾT KẾ DUYỆT MẪU",
            captionSpans: [
              { text: "(Đính kèm theo đơn mua hàng số: " },
              { text: order.code, bold: true },
              { text: " — Ngày: " },
              { text: date, bold: true },
              { text: ")" },
            ],
            imageUrl: designFileUrl(order.designFileKey),
          }
        : undefined,
  };
};

/** Build the Typst sheet spec for Sheet 9 (Phiếu giao hàng gia công — A5 portrait, zero money). */
export const printJobPdfSpec = (job: PrintJobView): PdfSheetSpec => {
  const date = formatDocumentDate(job.sentAt ?? job.createdAt);
  return {
    filename: pdfFilenameFor("silk_job", job.code),
    pageSetup: "a5-portrait",
    title: "PHIẾU GIAO HÀNG GIA CÔNG",
    subtitleSpans: [
      { text: `${labelFor("entity", "print_job")}: ` },
      { text: job.code, bold: true },
      { text: `   |   ${labelFor("field", "date")}: ` },
      { text: date, bold: true },
    ],
    showWatermark: false,
    showLetterhead: false,
    compactCompanyHeader: "BAO BÌ VẠN PHÁT",
    infoBlocks: [
      {
        kind: "kv",
        rows: [
          {
            label: `${labelFor("entity", "supplier")}:`,
            value: job.supplier.name,
            boldValue: true,
          },
        ],
      },
    ],
    table: {
      columns: [
        { header: labelFor("entity", "sales_order"), widthPct: 18, align: "left" },
        { header: labelFor("entity", "customer"), widthPct: 24, align: "left" },
        { header: labelFor("entity", "product"), widthPct: 32, align: "left" },
        { header: labelFor("field", "unit"), widthPct: 10, align: "center" },
        { header: labelFor("field", "quantity"), widthPct: 16, align: "right" },
      ],
      rows: job.lines.map((line) => [
        line.salesOrderCode ?? "",
        line.customer?.name ?? "",
        line.materialSpec === null
          ? line.name
          : { title: line.name, lines: [line.materialSpec] },
        silkUnitOf(line),
        formatNumber(line.sent),
      ]),
    },
    signatures: {
      layout: "columns",
      gapMm: 14,
      items: [
        { role: "Người giao hàng" },
        { role: labelFor("entity", "supplier") },
      ],
    },
  };
};
