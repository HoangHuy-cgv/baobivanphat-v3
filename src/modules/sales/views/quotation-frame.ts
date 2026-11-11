import type { ProductGroup, PrintType } from "../model/order.ts";
import {
  allowsDecimalQuantity,
  formatMicrosQuantity,
  parseQuoteQuantityMicros,
  type QuotationView,
} from "../model/quotation.ts";
import { orderDateLabel } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL, QUOTATION_STATE_LABEL } from "./labels.ts";

export type QuotationTab = "pending_price" | "priced" | "history";

export const QUOTATION_TABS: readonly { id: QuotationTab; label: string; testId: string }[] = [
  { id: "pending_price", label: "Chờ tính giá", testId: "quote-tab-pending" },
  { id: "priced", label: "Đã có giá", testId: "quote-tab-priced" },
  { id: "history", label: "Lịch sử", testId: "quote-tab-history" },
];

export const QUOTE_POUCH_STYLE_LABEL: Record<string, string> = {
  stand_up_pouch: "Túi đáy đứng",
  three_side_seal: "Túi ép 3 biên",
  side_gusset: "Túi xếp hông",
  flat_bottom_pouch: "Túi đáy bằng",
  quad_seal: "Túi 4 biên",
  pillow_bag: "Túi gối",
  t_shirt_bag: "Túi hai quai",
  die_cut_handle: "Túi đục lỗ quai",
};

export const QUOTE_SEAL_TYPE_LABEL: Record<string, string> = {
  back_center: "Hàn lưng giữa",
  back_offset: "Hàn lưng lệch",
  none: "Không hàn lưng",
};

export const QUOTE_CLOSURE_LABEL: Record<string, string> = {
  open: "Miệng mở",
  zipper: "Zipper",
  zipper_slider: "Khóa kéo slider",
  adhesive_tape: "Băng keo miệng",
  spout: "Đóng vòi",
};

export const QUOTE_HANDLE_LABEL: Record<string, string> = {
  none: "Không quai",
  fit_handle: "Đóng quai",
};

export const QUOTE_FEATURE_LABEL: Record<string, string> = {
  tear_notch: "Khía xé",
  hang_hole: "Lỗ treo",
  fold_over_header: "Miệng gập",
  tag: "Dán tem",
};

export type QuotationRowView = {
  id: string;
  code: string;
  tab: QuotationTab;
  dateLabel: string;
  customerName: string;
  groupLabel: string;
  printLabel: string;
  lineCountLabel: string;
  expiresLabel: string;
  state: QuotationView["effectiveState"];
  stateLabel: string;
  searchText: string;
};

export function placeQuotation(quote: Pick<QuotationView, "effectiveState">): QuotationTab {
  if (quote.effectiveState === "pending_price") return "pending_price";
  if (quote.effectiveState === "priced") return "priced";
  return "history";
}

function fold(text: string): string {
  return text.normalize("NFC").trim().toLowerCase();
}

export function projectQuotations(quotations: QuotationView[], query: string): QuotationRowView[] {
  const needle = fold(query);
  const rows: QuotationRowView[] = [];
  for (const quote of quotations) {
    const searchText = fold(
      [
        quote.code,
        quote.customer.code,
        quote.customer.name,
        quote.brand ?? "",
        quote.convertedOrderCode ?? "",
        ...quote.lines.map((line) => line.productName),
      ].join(" "),
    );
    if (needle !== "" && !searchText.includes(needle)) continue;
    rows.push({
      id: quote.id,
      code: quote.code,
      tab: placeQuotation(quote),
      dateLabel: orderDateLabel(quote.createdAt),
      customerName: quote.customer.name,
      groupLabel: GROUP_LABEL[quote.productGroup],
      printLabel: PRINT_TYPE_LABEL[quote.printType],
      lineCountLabel: `${quote.lines.length} dòng`,
      expiresLabel: quote.expiresAt ? orderDateLabel(quote.expiresAt) : "—",
      state: quote.effectiveState,
      stateLabel: QUOTATION_STATE_LABEL[quote.effectiveState],
      searchText,
    });
  }
  return rows;
}

export function quoteQtyLabel(quantity: number, group: ProductGroup): string {
  return `${quantity.toLocaleString("vi-VN", { maximumFractionDigits: 6 })} ${GROUP_UNIT[group]}`;
}

export function formatQuoteSpecSummary(
  spec: Record<string, unknown>,
  group: ProductGroup,
): string {
  if (group === "laminated_roll") {
    const parts: string[] = [];
    if (spec.cutPitchMm) parts.push(`Bước cắt ${String(spec.cutPitchMm)} mm`);
    if (spec.webWidthMm && spec.finishedWidthMm) {
      const lanes = Math.floor(Number(spec.webWidthMm) / Number(spec.finishedWidthMm));
      parts.push(`Khổ ${String(spec.webWidthMm)}/${String(spec.finishedWidthMm)} mm (${lanes} làn)`);
    }
    return parts.join(" · ") || "Cuộn màng ghép";
  }
  const style = typeof spec.pouchStyle === "string" ? QUOTE_POUCH_STYLE_LABEL[spec.pouchStyle] ?? spec.pouchStyle : "";
  const dims =
    spec.lengthMm && spec.widthMm
      ? `${String(spec.lengthMm)}×${String(spec.widthMm)} mm${spec.thicknessMic ? ` · ${String(spec.thicknessMic)} µm` : ""}`
      : "";
  return [style, dims].filter(Boolean).join(" · ") || "—";
}

export type QuoteDraftLine = {
  key: string;
  productId: string | null;
  productName: string;
  quantity: string;
  pouchStyle: string;
  sealType: string;
  closure: string;
  features: string[];
  handleType: string;
  lengthMm: string;
  widthMm: string;
  thicknessMic: string;
  bottomGussetMm: string;
  sideGussetMm: string;
  cutPitchMm: string;
  webWidthMm: string;
  finishedWidthMm: string;
};

export type QuoteDraft = {
  quotationId: string | null;
  customerId: string;
  brand: string;
  productGroup: ProductGroup;
  printType: PrintType;
  hasCylinder: boolean;
  colorCount: string;
  designFileKey: string;
  note: string;
  lines: QuoteDraftLine[];
};

export function emptyQuoteDraft(): QuoteDraft {
  return {
    quotationId: null,
    customerId: "",
    brand: "",
    productGroup: "laminated_pouch",
    printType: "rotogravure",
    hasCylinder: false,
    colorCount: "4",
    designFileKey: "",
    note: "",
    lines: [],
  };
}

export function emptyQuoteLine(group: ProductGroup): QuoteDraftLine {
  return {
    key: `ql-${Date.now()}-${Math.random()}`,
    productId: null,
    productName: "",
    quantity: allowsDecimalQuantity(group) ? "50" : "1000",
    pouchStyle: group === "tui_ngcs" ? "stand_up_pouch" : "three_side_seal",
    sealType: "none",
    closure: group === "tui_ngcs" ? "spout" : "zipper",
    features: [],
    handleType: "none",
    lengthMm: "220",
    widthMm: "150",
    thicknessMic: "80",
    bottomGussetMm: "40",
    sideGussetMm: "30",
    cutPitchMm: "250",
    webWidthMm: "700",
    finishedWidthMm: "350",
  };
}

export function quoteDraftFromView(view: QuotationView): QuoteDraft {
  return {
    quotationId: view.id,
    customerId: view.customer.id,
    brand: view.brand ?? "",
    productGroup: view.productGroup,
    printType: view.printType,
    hasCylinder: view.hasCylinder ?? false,
    colorCount: view.colorCount !== null ? String(view.colorCount) : "4",
    designFileKey: view.designFileKey ?? "",
    note: view.note ?? "",
    lines: view.lines.map((line) => ({
      key: line.id,
      productId: line.productId,
      productName: line.productName,
      quantity: formatMicrosQuantity(line.quantityMicros),
      pouchStyle: String(line.spec.pouchStyle ?? "three_side_seal"),
      sealType: String(line.spec.sealType ?? "none"),
      closure: String(line.spec.closure ?? "open"),
      features: Array.isArray(line.spec.features) ? line.spec.features.map(String) : [],
      handleType: String(line.spec.handleType ?? "none"),
      lengthMm: line.spec.lengthMm ? String(line.spec.lengthMm) : "",
      widthMm: line.spec.widthMm ? String(line.spec.widthMm) : "",
      thicknessMic: line.spec.thicknessMic ? String(line.spec.thicknessMic) : "",
      bottomGussetMm: line.spec.bottomGussetMm ? String(line.spec.bottomGussetMm) : "",
      sideGussetMm: line.spec.sideGussetMm ? String(line.spec.sideGussetMm) : "",
      cutPitchMm: line.spec.cutPitchMm ? String(line.spec.cutPitchMm) : "",
      webWidthMm: line.spec.webWidthMm ? String(line.spec.webWidthMm) : "",
      finishedWidthMm: line.spec.finishedWidthMm ? String(line.spec.finishedWidthMm) : "",
    })),
  };
}

export function buildQuotePayload(draft: QuoteDraft): string {
  const isCustom = draft.productGroup === "laminated_pouch" || draft.productGroup === "laminated_roll";
  return JSON.stringify({
    customerId: draft.customerId,
    brand: isCustom ? null : draft.brand.trim() || null,
    productGroup: draft.productGroup,
    printType: draft.printType,
    hasCylinder: draft.printType === "rotogravure" ? draft.hasCylinder : null,
    colorCount:
      draft.printType === "rotogravure" && draft.colorCount.trim() !== ""
        ? Number(draft.colorCount)
        : null,
    designFileKey: draft.printType === "no_print" ? null : draft.designFileKey.trim() || null,
    note: draft.note.trim() || null,
    lines: draft.lines.map((line) => {
      let qty = Number(line.quantity);
      try {
        qty = parseQuoteQuantityMicros(line.quantity, draft.productGroup) / 1_000_000;
      } catch {
        // Keep raw numeric value so server returns canonical error code on bad input.
      }
      if (line.productId) {
        return { productId: line.productId, quantity: qty };
      }
      if (draft.productGroup === "laminated_roll") {
        return {
          productName: line.productName,
          quantity: qty,
          cutPitchMm: line.cutPitchMm || null,
          webWidthMm: line.webWidthMm || null,
          finishedWidthMm: line.finishedWidthMm || null,
        };
      }
      const needsBottom =
        line.pouchStyle === "stand_up_pouch" || line.pouchStyle === "flat_bottom_pouch";
      const needsSide =
        line.pouchStyle === "side_gusset" ||
        line.pouchStyle === "flat_bottom_pouch" ||
        line.pouchStyle === "quad_seal";
      return {
        productName: line.productName,
        quantity: qty,
        pouchStyle: line.pouchStyle,
        sealType: line.sealType,
        closure: line.closure,
        features: line.features,
        handleType: line.handleType,
        lengthMm: line.lengthMm || null,
        widthMm: line.widthMm || null,
        thicknessMic: line.thicknessMic || null,
        bottomGussetMm: needsBottom ? line.bottomGussetMm || null : null,
        sideGussetMm: needsSide ? line.sideGussetMm || null : null,
      };
    }),
  });
}
