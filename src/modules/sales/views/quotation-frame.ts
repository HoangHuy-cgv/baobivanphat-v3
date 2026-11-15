import {
  CUSTOM_OWNED_GROUPS,
  allowsDecimalQuantity,
  formatMicrosQuantity,
  type PrintType,
  type ProductGroup,
} from "../model/order.ts";
import {
  QUOTATION_PRODUCT_GROUPS,
  parseQuoteQuantityMicros,
  type QuotationView,
} from "../model/quotation.ts";
import { orderDateLabel } from "./frame.ts";
import { labelFor } from "../../../labels/index.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL, QUOTATION_STATE_LABEL } from "./labels.ts";

export type QuotationTab = "pending_price" | "priced" | "history";

export const QUOTATION_TABS: readonly { id: QuotationTab; label: string; testId: string }[] = [
  { id: "pending_price", label: QUOTATION_STATE_LABEL.pending_price, testId: "quote-tab-pending" },
  { id: "priced", label: QUOTATION_STATE_LABEL.priced, testId: "quote-tab-priced" },
  { id: "history", label: "Lịch sử", testId: "quote-tab-history" },
];

export const QUOTATION_GROUPS: readonly ProductGroup[] = QUOTATION_PRODUCT_GROUPS;

export function isCustomQuoteGroup(group: ProductGroup): boolean {
  return CUSTOM_OWNED_GROUPS.includes(group);
}

export function needsBottomGusset(pouchStyle: string): boolean {
  return pouchStyle === "stand_up_pouch" || pouchStyle === "flat_bottom_pouch";
}

export function needsSideGusset(pouchStyle: string): boolean {
  return (
    pouchStyle === "side_gusset" ||
    pouchStyle === "flat_bottom_pouch" ||
    pouchStyle === "quad_seal"
  );
}

export const QUOTE_POUCH_STYLE_LABEL: Record<string, string> = {
  stand_up_pouch: labelFor("pouch_style", "stand_up_pouch"),
  three_side_seal: labelFor("pouch_style", "three_side_seal"),
  pillow_bag: labelFor("pouch_style", "pillow_bag"),
  side_gusset: labelFor("pouch_style", "side_gusset"),
  flat_bottom_pouch: labelFor("pouch_style", "flat_bottom_pouch"),
  quad_seal: labelFor("pouch_style", "quad_seal"),
  t_shirt_bag: labelFor("pouch_style", "t_shirt_bag"),
  die_cut_handle: labelFor("pouch_style", "die_cut_handle"),
};

export const QUOTE_SEAL_TYPE_LABEL: Record<string, string> = {
  back_center: labelFor("seal_type", "back_center"),
  back_offset: labelFor("seal_type", "back_offset"),
  none: labelFor("seal_type", "none"),
};

export const QUOTE_CLOSURE_LABEL: Record<string, string> = {
  open: labelFor("closure", "open"),
  zipper: labelFor("closure", "zipper"),
  zipper_slider: labelFor("closure", "zipper_slider"),
  adhesive_tape: labelFor("closure", "adhesive_tape"),
  spout: labelFor("closure", "spout"),
};

export const QUOTE_HANDLE_LABEL: Record<string, string> = {
  none: "Không quai",
  fit_handle: labelFor("handle_type", "fit_handle"),
};

export const QUOTE_FEATURE_LABEL: Record<string, string> = {
  tear_notch: labelFor("feature", "tear_notch"),
  hang_hole: labelFor("feature", "hang_hole"),
  fold_over_header: labelFor("feature", "fold_over_header"),
  tag: "Tem",
};

export const LAMINATED_STRUCTURE_LAYERS = [
  { key: "print", label: "Màng in", color: "#3b82f6", options: ["PET", "OPP"] },
  { key: "barrier", label: "Màng cản", color: "#a855f7", options: ["AL", "MPET"] },
  { key: "reinforce", label: "Gia cường", color: "#f59e0b", options: ["PA"] },
  { key: "seal", label: "Hàn dán", color: "#10b981", options: ["PE Sữa", "PE Trong", "CPP", "MCPP"] },
] as const;

export const SINGLE_FILM_MATERIALS = ["HD", "PP", "PE Sữa", "PE Trong", "OPP"] as const;

export const QUOTE_POUCH_OPTIONS_BY_GROUP: Record<ProductGroup, readonly string[]> = {
  laminated_pouch: [
    "stand_up_pouch",
    "three_side_seal",
    "pillow_bag",
    "side_gusset",
    "flat_bottom_pouch",
    "quad_seal",
  ],
  single_film_pouch: ["t_shirt_bag", "die_cut_handle", "pillow_bag"],
  laminated_roll: [],
  tui_ngcs: [],
};

export function allowedClosuresForStyle(pouchStyle: string): readonly string[] {
  if (pouchStyle === "stand_up_pouch") return ["open", "zipper", "zipper_slider", "spout"];
  if (pouchStyle === "three_side_seal") return ["open", "zipper"];
  if (pouchStyle === "side_gusset" || pouchStyle === "quad_seal") return ["open", "spout"];
  if (pouchStyle === "flat_bottom_pouch") return ["open", "zipper", "zipper_slider"];
  if (pouchStyle === "pillow_bag") return ["open", "adhesive_tape"];
  return ["open"];
}

export function allowedSealsForStyle(pouchStyle: string): readonly string[] {
  if (pouchStyle === "stand_up_pouch" || pouchStyle === "side_gusset" || pouchStyle === "pillow_bag") {
    return ["none", "back_center", "back_offset"];
  }
  return ["none"];
}

export function allowedHandlesForStyle(pouchStyle: string): readonly string[] {
  if (
    pouchStyle === "stand_up_pouch" ||
    pouchStyle === "side_gusset" ||
    pouchStyle === "flat_bottom_pouch" ||
    pouchStyle === "quad_seal"
  ) {
    return ["none", "fit_handle"];
  }
  return ["none"];
}

export function allowedFeaturesForSpec(group: ProductGroup, pouchStyle: string): readonly string[] {
  if (group === "laminated_roll") return [];
  if (group === "single_film_pouch") {
    if (pouchStyle === "pillow_bag") return ["tear_notch", "fold_over_header"];
    if (pouchStyle === "die_cut_handle") return ["fold_over_header"];
    return [];
  }
  if (pouchStyle === "stand_up_pouch" || pouchStyle === "three_side_seal") {
    return ["tear_notch", "hang_hole", "tag"];
  }
  return ["tear_notch", "tag"];
}

export function parseLayerChips(materialSpec: string): Record<string, string | null> {
  const out: Record<string, string | null> = { print: null, barrier: null, reinforce: null, seal: null };
  const parts = materialSpec
    .split(/[/+]/)
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  for (const part of parts) {
    for (const layer of LAMINATED_STRUCTURE_LAYERS) {
      const matched = layer.options.find((opt) => part === opt.toLowerCase());
      if (matched) out[layer.key] = matched;
    }
  }
  return out;
}

export function toggleLaminatedMaterial(
  current: string,
  layerKey: string,
  option: string,
): string {
  const selected = parseLayerChips(current);
  selected[layerKey] = selected[layerKey] === option ? null : option;
  return LAMINATED_STRUCTURE_LAYERS.map((layer) => selected[layer.key])
    .filter((entry): entry is string => Boolean(entry))
    .join(" / ");
}

function fold(text: string): string {
  return text.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function nameHasBrand(productName: string, brand: string): boolean {
  const cleanBrand = fold(brand);
  if (cleanBrand === "") return false;
  return fold(productName).includes(cleanBrand);
}

export function withBrandInName(productName: string, brand: string, isCustom: boolean): string {
  const name = productName.trim();
  if (!isCustom || name === "") return name;
  const cleanBrand = brand.trim();
  if (cleanBrand === "" || nameHasBrand(name, cleanBrand)) return name;
  return `${name} - ${cleanBrand}`;
}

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
      lineCountLabel:
        quote.lines.length === 1
          ? quote.lines[0]!.productName
          : `${quote.lines[0]?.productName ?? "—"} (+${quote.lines.length - 1})`,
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

export function formatQuoteMaterial(spec: Record<string, unknown>): string {
  const val = typeof spec.materialSpec === "string" ? spec.materialSpec.trim() : "";
  return val === "" ? "—" : val;
}

export function formatQuotePouchSummary(spec: Record<string, unknown>, group: ProductGroup): string {
  if (group === "laminated_roll") return labelFor("product_group", "laminated_roll");
  const parts: string[] = [];
  if (typeof spec.pouchStyle === "string" && spec.pouchStyle !== "") {
    parts.push(QUOTE_POUCH_STYLE_LABEL[spec.pouchStyle] ?? spec.pouchStyle);
  }
  if (typeof spec.sealType === "string" && spec.sealType !== "" && spec.sealType !== "none") {
    parts.push(QUOTE_SEAL_TYPE_LABEL[spec.sealType] ?? spec.sealType);
  }
  if (typeof spec.closure === "string" && spec.closure !== "") {
    parts.push(QUOTE_CLOSURE_LABEL[spec.closure] ?? spec.closure);
  }
  if (typeof spec.handleType === "string" && spec.handleType !== "" && spec.handleType !== "none") {
    parts.push(QUOTE_HANDLE_LABEL[spec.handleType] ?? spec.handleType);
  }
  if (Array.isArray(spec.features) && spec.features.length > 0) {
    const featLabels = spec.features
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => QUOTE_FEATURE_LABEL[entry] ?? entry);
    if (featLabels.length > 0) parts.push(...featLabels);
  }
  return parts.join(" · ") || "—";
}

export function formatQuoteSizeSummary(spec: Record<string, unknown>, group: ProductGroup): string {
  if (group === "laminated_roll") {
    const parts: string[] = [];
    if (spec.cutPitchMm) parts.push(`Bước cắt ${String(spec.cutPitchMm)} mm`);
    if (spec.webWidthMm && spec.finishedWidthMm) {
      const lanes = Math.floor(Number(spec.webWidthMm) / Number(spec.finishedWidthMm));
      parts.push(`Khổ ${String(spec.webWidthMm)} / ${String(spec.finishedWidthMm)} mm (${lanes} làn)`);
    }
    if (spec.thicknessMic) parts.push(`${String(spec.thicknessMic)} mic`);
    return parts.join(" · ") || "—";
  }
  const dims: string[] = [];
  if (spec.lengthMm && spec.widthMm) {
    let base = `${String(spec.lengthMm)} × ${String(spec.widthMm)}`;
    if (spec.bottomGussetMm) base += ` × đáy ${String(spec.bottomGussetMm)}`;
    if (spec.sideGussetMm) base += ` × hông ${String(spec.sideGussetMm)}`;
    dims.push(`${base} mm`);
  }
  if (spec.thicknessMic) dims.push(`(${String(spec.thicknessMic)} mic)`);
  return dims.join(" ") || "—";
}

export type QuoteSpecDraft = {
  materialSpec: string;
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

export type QuoteDraftLine = QuoteSpecDraft & {
  key: string;
  productId: string | null;
  productName: string;
  quantity: string;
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
  primaryName: string;
  primaryQty: string;
  spec: QuoteSpecDraft;
  lines: QuoteDraftLine[];
};

export function defaultSpecForGroup(group: ProductGroup): QuoteSpecDraft {
  if (group === "single_film_pouch") {
    return {
      materialSpec: "PE Trong",
      pouchStyle: "pillow_bag",
      sealType: "back_center",
      closure: "open",
      features: [],
      handleType: "none",
      lengthMm: "300",
      widthMm: "200",
      thicknessMic: "60",
      bottomGussetMm: "40",
      sideGussetMm: "30",
      cutPitchMm: "250",
      webWidthMm: "700",
      finishedWidthMm: "350",
    };
  }
  return {
    materialSpec: "PET / MPET / PE Sữa",
    pouchStyle: "stand_up_pouch",
    sealType: "none",
    closure: "open",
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

export function emptyQuoteLine(group: ProductGroup): QuoteDraftLine {
  return {
    key: `ql-${Date.now()}-${Math.random()}`,
    productId: null,
    productName: "",
    quantity: allowsDecimalQuantity(group) ? "50" : "1000",
    ...defaultSpecForGroup(group),
  };
}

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
    primaryName: "",
    primaryQty: "1000",
    spec: defaultSpecForGroup("laminated_pouch"),
    lines: [],
  };
}

function lineFromView(line: QuotationView["lines"][number]): QuoteDraftLine {
  return {
    key: line.id,
    productId: line.productId,
    productName: line.productName,
    quantity: formatMicrosQuantity(line.quantityMicros),
    materialSpec: typeof line.spec.materialSpec === "string" ? line.spec.materialSpec : "",
    pouchStyle: String(line.spec.pouchStyle ?? "stand_up_pouch"),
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
  };
}

export function quoteDraftFromView(view: QuotationView): QuoteDraft {
  const mappedLines = view.lines.map(lineFromView);
  const first = mappedLines[0];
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
    primaryName: mappedLines.length === 1 && first ? first.productName : "",
    primaryQty:
      mappedLines.length === 1 && first
        ? first.quantity
        : allowsDecimalQuantity(view.productGroup)
          ? "50"
          : "1000",
    spec: first
      ? {
          materialSpec: first.materialSpec,
          pouchStyle: first.pouchStyle,
          sealType: first.sealType,
          closure: first.closure,
          features: first.features,
          handleType: first.handleType,
          lengthMm: first.lengthMm,
          widthMm: first.widthMm,
          thicknessMic: first.thicknessMic,
          bottomGussetMm: first.bottomGussetMm,
          sideGussetMm: first.sideGussetMm,
          cutPitchMm: first.cutPitchMm,
          webWidthMm: first.webWidthMm,
          finishedWidthMm: first.finishedWidthMm,
        }
      : defaultSpecForGroup(view.productGroup),
    lines: mappedLines.length > 1 || (first && first.productId !== null) ? mappedLines : [],
  };
}

function serializeSpecLine(
  productName: string,
  quantityRaw: string,
  spec: QuoteSpecDraft,
  draft: QuoteDraft,
  productId: string | null = null,
): Record<string, unknown> {
  const isCustom = isCustomQuoteGroup(draft.productGroup);
  let qty: number;
  const rawClean = quantityRaw?.trim() ?? "";
  try {
    qty =
      parseQuoteQuantityMicros(
        rawClean || (allowsDecimalQuantity(draft.productGroup) ? "50" : "1000"),
        draft.productGroup,
      ) / 1_000_000;
  } catch {
    qty = Number(rawClean) || (allowsDecimalQuantity(draft.productGroup) ? 50 : 1000);
  }
  if (productId) {
    return { productId, quantity: qty };
  }
  const finalName = withBrandInName(productName, draft.brand, isCustom);
  if (draft.productGroup === "laminated_roll") {
    return {
      productName: finalName,
      quantity: qty,
      materialSpec: spec.materialSpec.trim() || null,
      cutPitchMm: spec.cutPitchMm || null,
      webWidthMm: spec.webWidthMm || null,
      finishedWidthMm: spec.finishedWidthMm || null,
      thicknessMic: spec.thicknessMic || null,
    };
  }
  const needsBottom = needsBottomGusset(spec.pouchStyle);
  const needsSide = needsSideGusset(spec.pouchStyle);
  return {
    productName: finalName,
    quantity: qty,
    materialSpec: spec.materialSpec.trim() || null,
    pouchStyle: spec.pouchStyle,
    sealType: spec.sealType,
    closure: spec.closure,
    features: spec.features,
    handleType: spec.handleType,
    lengthMm: spec.lengthMm || null,
    widthMm: spec.widthMm || null,
    thicknessMic: spec.thicknessMic || null,
    bottomGussetMm: needsBottom ? spec.bottomGussetMm || null : null,
    sideGussetMm: needsSide ? spec.sideGussetMm || null : null,
  };
}

export function buildQuotePayload(draft: QuoteDraft): string {
  const isCustom = isCustomQuoteGroup(draft.productGroup);
  const effectiveLines =
    draft.lines.length > 0
      ? draft.lines.map((line) =>
          serializeSpecLine(
            line.productName,
            line.quantity,
            isCustom ? draft.spec : line,
            draft,
            line.productId,
          ),
        )
      : draft.primaryName.trim() !== ""
        ? [serializeSpecLine(draft.primaryName, draft.primaryQty, draft.spec, draft, null)]
        : [];
  return JSON.stringify({
    customerId: draft.customerId,
    brand: draft.brand.trim() || null,
    productGroup: draft.productGroup,
    printType: draft.printType,
    hasCylinder: draft.printType === "rotogravure" ? draft.hasCylinder : null,
    colorCount:
      draft.printType === "rotogravure" && draft.colorCount.trim() !== ""
        ? Number(draft.colorCount)
        : null,
    designFileKey: draft.printType === "no_print" ? null : draft.designFileKey.trim() || null,
    note: draft.note.trim() || null,
    lines: effectiveLines,
  });
}
