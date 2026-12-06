import { labelFor } from "../../../labels/index.ts";
import {
  exportPdfModel,
  formatDocumentDate,
  pdfFilenameFor,
  type PdfDocModel,
} from "../../platform/public.ts";
import { designFileUrl } from "../../sales/public.ts";
import { formatMoney, formatNumber } from "./format.ts";
import { shouldIncludePurchaseImagePage } from "./purchase-print.tsx";
import type { PurchaseOrderView } from "./types.ts";

export const purchaseOrderPdfModel = (order: PurchaseOrderView): PdfDocModel => ({
  filename: pdfFilenameFor("purchase", order.code),
  orientation: "A4-portrait",
  title: "\u0110\u01a0N MUA H\u00c0NG",
  meta: `S\u1ed1 \u0111\u01a1n mua: ${order.code}   |   Ng\u00e0y \u0111\u1eb7t: ${formatDocumentDate(order.createdAt)}`,
  infoRows: [
    { label: "Nh\u00e0 cung c\u1ea5p:", value: order.supplier.name },
    { label: "S\u1ed1 \u0111\u01a1n mua:", value: order.code },
    { label: "Ti\u1ec1n h\u00e0ng (ch\u01b0a VAT):", value: formatMoney(order.subtotal) },
    { label: "VAT (8%):", value: formatMoney(order.vat) },
    { label: "T\u1ed5ng c\u1ed9ng:", value: formatMoney(order.amount) },
    ...(order.note ? [{ label: "Ghi ch\u00fa:", value: order.note }] : []),
  ],
  head: ["T\u00ean h\u00e0ng", "S\u1ed1 l\u01b0\u1ee3ng", "\u0110\u01a1n v\u1ecb", "Th\u00e0nh ti\u1ec1n"],
  widths: [0.49, 0.17, 0.14, 0.2],
  aligns: ["left", "right", "left", "right"],
  rows: order.lines.map((line) => [
    line.fullName ?? line.name,
    formatNumber(line.quantity),
    labelFor("unit", line.unit),
    formatMoney(line.lineAmount),
  ]),
  totals: [],
  words: "",
  sections: [],
  signRoles: [
    "\u0110\u1ea0I DI\u1ec6N B\u00caN MUA",
    "\u0110\u1ea0I DI\u1ec6N NH\u00c0 CUNG C\u1ea4P",
  ],
  signHint: "(K\u00fd, ghi r\u00f5 h\u1ecd t\u00ean)",
  appendix:
    shouldIncludePurchaseImagePage(order) && order.designFileKey
      ? {
          title: "PH\u1ee4 L\u1ee4C: H\u00ccNH \u1ea2NH THI\u1ebeT K\u1ebe DUY\u1ec6T M\u1eaaU",
          caption: `(\u0110\u00ednh k\u00e8m theo \u0111\u01a1n mua h\u00e0ng s\u1ed1: ${order.code} \u2014 Ng\u00e0y: ${formatDocumentDate(order.createdAt)})`,
          imageUrl: designFileUrl(order.designFileKey),
        }
      : undefined,
});

export const downloadPurchaseOrderPdf = (order: PurchaseOrderView): Promise<void> =>
  exportPdfModel(purchaseOrderPdfModel(order));
