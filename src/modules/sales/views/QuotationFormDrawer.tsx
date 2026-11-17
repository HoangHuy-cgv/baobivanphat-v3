import { useId, useState } from "react";
import { Form } from "react-router";

import { PRINT_TYPES, allowsDecimalQuantity, type PrintType, type ProductGroup } from "../model/order.ts";
import { labelFor } from "../../../labels/index.ts";
import { MediaThumb } from "./MediaThumb.tsx";
import type { FrameAlert } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL } from "./labels.ts";
import {
  LAMINATED_STRUCTURE_LAYERS,
  QUOTATION_GROUPS,
  QUOTE_POUCH_OPTIONS_BY_GROUP,
  QUOTE_POUCH_STYLE_LABEL,
  SINGLE_FILM_MATERIALS,
  allowedClosuresForStyle,
  allowedFeaturesForSpec,
  allowedHandlesForStyle,
  allowedSealsForStyle,
  buildQuotePayload,
  defaultSpecForGroup,
  emptyQuoteLine,
  isCustomQuoteGroup,
  nameHasBrand,
  needsBottomGusset as hasBottomGusset,
  needsSideGusset as hasSideGusset,
  parseLayerChips,
  quoteQtyLabel,
  toggleLaminatedMaterial,
  withBrandInName,
  type QuoteDraft,
  type QuoteDraftLine,
  type QuoteSpecDraft,
} from "./quotation-frame.ts";
import type { OptionCustomer, OptionProduct } from "./sales-decode.ts";

export function QuotationFormDrawer({
  mode,
  draft,
  customers,
  products,
  alert,
  pending,
  onDraft,
  onCancel,
}: {
  mode: "create" | "edit";
  draft: QuoteDraft;
  customers: OptionCustomer[];
  products: OptionProduct[];
  alert: FrameAlert | null;
  pending: boolean;
  onDraft: (next: QuoteDraft) => void;
  onCancel: () => void;
}) {
  const brandListId = useId();
  const [pickExistingOpen, setPickExistingOpen] = useState(false);
  const [existingId, setExistingId] = useState("");
  const [existingQty, setExistingQty] = useState("1000");

  const isCustomGroup = isCustomQuoteGroup(draft.productGroup);
  const groupsLocked = draft.lines.length > 0;
  const spec = draft.spec;

  const selectedCustomer = customers.find((c) => c.id === draft.customerId) ?? null;
  const customerBrands = selectedCustomer?.brands ?? [];

  const unpricedMatches = products.filter((product) => {
    if (product.sellingPrice !== null) return false;
    if (product.productGroup !== draft.productGroup) return false;
    if (product.printType !== draft.printType) return false;
    if (
      isCustomGroup &&
      draft.customerId !== "" &&
      product.customerId !== null &&
      product.customerId !== draft.customerId
    ) {
      return false;
    }
    return true;
  });
  const pickedExisting =
    unpricedMatches.find((entry) => entry.id === existingId) ?? unpricedMatches[0] ?? null;

  function patchSpec(patch: Partial<QuoteSpecDraft>) {
    onDraft({ ...draft, spec: { ...draft.spec, ...patch } });
  }

  function switchGroup(group: ProductGroup) {
    if (groupsLocked) return;
    const nextPrint: PrintType =
      group === "single_film_pouch" ? "silk_screen" : draft.printType === "silk_screen" ? "rotogravure" : draft.printType;
    const nextQty = allowsDecimalQuantity(group) ? "50" : "1000";
    onDraft({
      ...draft,
      productGroup: group,
      printType: nextPrint,
      primaryQty: nextQty,
      spec: defaultSpecForGroup(group),
    });
  }

  function switchPouchStyle(style: string) {
    const closures = allowedClosuresForStyle(style);
    const seals = allowedSealsForStyle(style);
    const handles = allowedHandlesForStyle(style);
    const allowedFeatures = allowedFeaturesForSpec(draft.productGroup, style);
    const nextClosure = closures.includes(spec.closure) ? spec.closure : closures[0]!;
    const nextSeal = seals.includes(spec.sealType)
      ? spec.sealType
      : style === "pillow_bag" && seals.includes("back_center")
        ? "back_center"
        : seals[0]!;
    const nextHandle = handles.includes(spec.handleType) ? spec.handleType : "none";
    const nextFeatures = spec.features.filter((entry) => allowedFeatures.includes(entry));
    patchSpec({
      pouchStyle: style,
      closure: nextClosure,
      sealType: nextSeal,
      handleType: nextHandle,
      features: nextFeatures,
    });
  }

  function switchPrint(printType: PrintType) {
    if (groupsLocked) return;
    onDraft({
      ...draft,
      printType,
      designFileKey: printType === "no_print" ? "" : draft.designFileKey,
    });
  }

  function addSpecLine() {
    if (draft.primaryName.trim() === "") return;
    const finalName = withBrandInName(draft.primaryName, draft.brand, isCustomGroup);
    const line: QuoteDraftLine = {
      key: `ql-${Date.now()}-${Math.random()}`,
      productId: null,
      productName: finalName,
      quantity: draft.primaryQty.trim() || (allowsDecimalQuantity(draft.productGroup) ? "50" : "1000"),
      ...draft.spec,
    };
    onDraft({
      ...draft,
      primaryName: "",
      lines: [...draft.lines, line],
    });
  }

  function addExistingLine() {
    if (!pickedExisting) return;
    const entry: QuoteDraftLine = {
      ...emptyQuoteLine(draft.productGroup),
      productId: pickedExisting.id,
      productName: pickedExisting.name,
      quantity: existingQty.trim() || (allowsDecimalQuantity(draft.productGroup) ? "50" : "1000"),
    };
    onDraft({ ...draft, lines: [...draft.lines, entry] });
    setExistingQty(allowsDecimalQuantity(draft.productGroup) ? "50" : "1000");
    setPickExistingOpen(false);
  }

  const pouchOptions = QUOTE_POUCH_OPTIONS_BY_GROUP[draft.productGroup] ?? [];
  const needsBottomGusset = hasBottomGusset(spec.pouchStyle);
  const needsSideGusset = hasSideGusset(spec.pouchStyle);
  const layerChips = parseLayerChips(spec.materialSpec);
  const qtyStep = allowsDecimalQuantity(draft.productGroup) ? "any" : "1";
  const qtyMin = allowsDecimalQuantity(draft.productGroup) ? "0.000001" : "1";
  const resolvedPreviewName =
    isCustomGroup && draft.primaryName.trim() !== "" && draft.brand.trim() !== "" && !nameHasBrand(draft.primaryName, draft.brand)
      ? withBrandInName(draft.primaryName, draft.brand, true)
      : null;
  const canSubmit =
    !pending &&
    draft.customerId !== "" &&
    (draft.lines.length > 0 || draft.primaryName.trim() !== "");

  const closureChips: Array<{
    key: string;
    label: string;
    testId: string;
    active: boolean;
    onToggle: () => void;
  }> = [];

  const featureChips: Array<{
    key: string;
    label: string;
    testId: string;
    active: boolean;
    onToggle: () => void;
  }> = [];

  if (spec.pouchStyle === "stand_up_pouch") {
    closureChips.push(
      {
        key: "zipper",
        label: labelFor("closure", "zipper"),
        testId: "quote-closure-zipper",
        active: spec.closure === "zipper",
        onToggle: () => patchSpec({ closure: spec.closure === "zipper" ? "open" : "zipper" }),
      },
      {
        key: "spout",
        label: "Gắn vòi",
        testId: "quote-closure-spout",
        active: spec.closure === "spout",
        onToggle: () => patchSpec({ closure: spec.closure === "spout" ? "open" : "spout" }),
      },
    );
    featureChips.push(
      {
        key: "tear_notch",
        label: labelFor("feature", "tear_notch"),
        testId: "quote-feature-tear_notch",
        active: spec.features.includes("tear_notch"),
        onToggle: () =>
          patchSpec({
            features: spec.features.includes("tear_notch")
              ? spec.features.filter((f) => f !== "tear_notch")
              : [...spec.features, "tear_notch"],
          }),
      },
      {
        key: "hang_hole",
        label: labelFor("feature", "hang_hole"),
        testId: "quote-feature-hang_hole",
        active: spec.features.includes("hang_hole"),
        onToggle: () =>
          patchSpec({
            features: spec.features.includes("hang_hole")
              ? spec.features.filter((f) => f !== "hang_hole")
              : [...spec.features, "hang_hole"],
          }),
      },
    );
  } else if (spec.pouchStyle === "three_side_seal") {
    closureChips.push({
      key: "zipper",
      label: labelFor("closure", "zipper"),
      testId: "quote-closure-zipper",
      active: spec.closure === "zipper",
      onToggle: () => patchSpec({ closure: spec.closure === "zipper" ? "open" : "zipper" }),
    });
    featureChips.push(
      {
        key: "tear_notch",
        label: labelFor("feature", "tear_notch"),
        testId: "quote-feature-tear_notch",
        active: spec.features.includes("tear_notch"),
        onToggle: () =>
          patchSpec({
            features: spec.features.includes("tear_notch")
              ? spec.features.filter((f) => f !== "tear_notch")
              : [...spec.features, "tear_notch"],
          }),
      },
      {
        key: "hang_hole",
        label: labelFor("feature", "hang_hole"),
        testId: "quote-feature-hang_hole",
        active: spec.features.includes("hang_hole"),
        onToggle: () =>
          patchSpec({
            features: spec.features.includes("hang_hole")
              ? spec.features.filter((f) => f !== "hang_hole")
              : [...spec.features, "hang_hole"],
          }),
      },
    );
  } else if (spec.pouchStyle === "flat_bottom_pouch") {
    closureChips.push(
      {
        key: "zipper",
        label: labelFor("closure", "zipper"),
        testId: "quote-closure-zipper",
        active: spec.closure === "zipper",
        onToggle: () => patchSpec({ closure: spec.closure === "zipper" ? "open" : "zipper" }),
      },
      {
        key: "zipper_slider",
        label: "Zipper trượt",
        testId: "quote-closure-zipper_slider",
        active: spec.closure === "zipper_slider",
        onToggle: () =>
          patchSpec({ closure: spec.closure === "zipper_slider" ? "open" : "zipper_slider" }),
      },
    );
    featureChips.push({
      key: "tear_notch",
      label: labelFor("feature", "tear_notch"),
      testId: "quote-feature-tear_notch",
      active: spec.features.includes("tear_notch"),
      onToggle: () =>
        patchSpec({
          features: spec.features.includes("tear_notch")
            ? spec.features.filter((f) => f !== "tear_notch")
            : [...spec.features, "tear_notch"],
        }),
    });
  } else if (spec.pouchStyle === "side_gusset" || spec.pouchStyle === "quad_seal") {
    closureChips.push({
      key: "spout",
      label: "Gắn vòi",
      testId: "quote-closure-spout",
      active: spec.closure === "spout",
      onToggle: () => patchSpec({ closure: spec.closure === "spout" ? "open" : "spout" }),
    });
    featureChips.push(
      {
        key: "back_center",
        label: labelFor("seal_type", "back_center"),
        testId: "quote-seal-back_center",
        active: spec.sealType === "back_center",
        onToggle: () =>
          patchSpec({ sealType: spec.sealType === "back_center" ? "none" : "back_center" }),
      },
      {
        key: "back_offset",
        label: labelFor("seal_type", "back_offset"),
        testId: "quote-seal-back_offset",
        active: spec.sealType === "back_offset",
        onToggle: () =>
          patchSpec({ sealType: spec.sealType === "back_offset" ? "none" : "back_offset" }),
      },
    );
  } else if (draft.productGroup === "single_film_pouch") {
    closureChips.push({
      key: "adhesive_tape",
      label: "Băng keo dán",
      testId: "quote-closure-adhesive_tape",
      active: spec.closure === "adhesive_tape",
      onToggle: () =>
        patchSpec({ closure: spec.closure === "adhesive_tape" ? "open" : "adhesive_tape" }),
    });
    featureChips.push(
      {
        key: "tear_notch",
        label: labelFor("feature", "tear_notch"),
        testId: "quote-feature-tear_notch",
        active: spec.features.includes("tear_notch"),
        onToggle: () =>
          patchSpec({
            features: spec.features.includes("tear_notch")
              ? spec.features.filter((f) => f !== "tear_notch")
              : [...spec.features, "tear_notch"],
          }),
      },
      {
        key: "fold_over_header",
        label: "Nẹp đầu / Lỗ treo",
        testId: "quote-feature-fold_over_header",
        active: spec.features.includes("fold_over_header"),
        onToggle: () =>
          patchSpec({
            features: spec.features.includes("fold_over_header")
              ? spec.features.filter((f) => f !== "fold_over_header")
              : [...spec.features, "fold_over_header"],
          }),
      },
    );
  }

  return (
    <Form method="post" className="order-create">
      <input type="hidden" name="intent" value={mode === "edit" ? "update-quote" : "create-quote"} />
      {draft.quotationId ? <input type="hidden" name="id" value={draft.quotationId} /> : null}
      <input type="hidden" name="payload" value={buildQuotePayload(draft)} />

      <div className="drawer-form__body quote-v1-stack">
        {alert ? (
          <div role="alert" className="sales-alert" data-testid="quote-form-alert">
            {alert.text}
          </div>
        ) : null}

        <div className="quote-customer-brand-row">
          <select
            className="field__input"
            aria-label="Khách hàng xin giá"
            data-testid="quote-customer-select"
            value={draft.customerId}
            onChange={(event) => onDraft({ ...draft, customerId: event.target.value })}
          >
            <option value="">Chọn khách hàng…</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>

          <div className="quote-boxed-row">
            <input
              type="text"
              aria-label="Thương hiệu xin giá"
              data-testid="quote-brand-input"
              className="quote-boxed-row__input"
              list={customerBrands.length > 0 ? brandListId : undefined}
              placeholder={isCustomGroup ? "Thương hiệu (bắt buộc)..." : `${labelFor("entity", "brand")}...`}
              value={draft.brand}
              onChange={(event) => onDraft({ ...draft, brand: event.target.value })}
            />
            {customerBrands.length > 0 ? (
              <datalist id={brandListId}>
                {customerBrands.map((brand) => (
                  <option key={brand} value={brand} />
                ))}
              </datalist>
            ) : null}
          </div>
        </div>

        <div className="quote-chips-3" role="group" aria-label="Nhóm hàng xin giá">
          {QUOTATION_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              data-testid={`quote-group-${group}`}
              className={`quote-chip${draft.productGroup === group ? " is-on" : ""}`}
              disabled={groupsLocked && draft.productGroup !== group}
              onClick={() => switchGroup(group)}
            >
              {GROUP_LABEL[group]}
            </button>
          ))}
        </div>

        {draft.productGroup !== "laminated_roll" ? (
          <>
            <div className="quote-chips-3" role="group" aria-label={labelFor("field", "pouch_style")}>
              {pouchOptions.map((style) => (
                <button
                  key={style}
                  type="button"
                  data-testid={`quote-style-${style}`}
                  className={`quote-chip${spec.pouchStyle === style ? " is-on" : ""}`}
                  onClick={() => switchPouchStyle(style)}
                >
                  {QUOTE_POUCH_STYLE_LABEL[style] ?? style}
                </button>
              ))}
              {Array.from({ length: Math.max(0, 6 - pouchOptions.length) }).map((_, idx) => (
                <button key={`lock-style-${idx}`} type="button" className="quote-chip is-locked" disabled>
                  ---
                </button>
              ))}
            </div>

            {closureChips.length > 0 ? (
              <div
                className={`quote-chips-${Math.min(4, Math.max(2, closureChips.length))}`}
                role="group"
                aria-label="Kiểu đóng gói miệng"
              >
                {closureChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    data-testid={chip.testId}
                    className={`quote-chip${chip.active ? " is-on" : ""}`}
                    onClick={chip.onToggle}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            ) : null}

            {featureChips.length > 0 ? (
              <div
                className={`quote-chips-${Math.min(4, Math.max(2, featureChips.length))}`}
                role="group"
                aria-label="Phụ kiện túi"
              >
                {featureChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    data-testid={chip.testId}
                    className={`quote-chip${chip.active ? " is-on" : ""}`}
                    onClick={chip.onToggle}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            ) : null}
          </>
        ) : null}

        <div className="quote-chips-4" role="group" aria-label="Kiểu in xin giá">
          {PRINT_TYPES.map((printType) => (
            <button
              key={printType}
              type="button"
              data-testid={`quote-print-${printType}`}
              className={`quote-chip${draft.printType === printType ? " is-on" : ""}`}
              disabled={groupsLocked && draft.printType !== printType}
              onClick={() => switchPrint(printType)}
            >
              {PRINT_TYPE_LABEL[printType]}
            </button>
          ))}
        </div>

        {draft.printType === "rotogravure" ? (
          <div className="quote-roto-block" data-testid="quote-roto-tooling">
            <div className="quote-chips-2">
              <button
                type="button"
                data-testid="quote-has-cyl-true"
                className={`quote-chip${draft.hasCylinder ? " is-on" : ""}`}
                onClick={() => onDraft({ ...draft, hasCylinder: true })}
              >
                Đã có trục
              </button>
              <button
                type="button"
                data-testid="quote-has-cyl-false"
                className={`quote-chip${!draft.hasCylinder ? " is-on" : ""}`}
                onClick={() => onDraft({ ...draft, hasCylinder: false })}
              >
                Chưa có trục
              </button>
            </div>
            {!draft.hasCylinder ? (
              <div className="quote-boxed-row quote-color-count-row">
                <span className="quote-boxed-row__label">Số màu:</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  aria-label="Số màu"
                  data-testid="quote-color-count"
                  className="quote-boxed-row__input num"
                  placeholder="3"
                  value={draft.colorCount}
                  onChange={(event) => onDraft({ ...draft, colorCount: event.target.value })}
                />
                <span className="quote-boxed-row__unit">{labelFor("field", "colour_count_suffix")}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="quote-dim-bar">
          <div className="quote-dim-bar__group">
            {draft.productGroup === "laminated_roll" ? (
              <>
                <label className="quote-dim-cell">
                  <span>Cắt</span>
                  <input
                    type="number"
                    min={1}
                    data-testid="quote-spec-cut-pitch"
                    className="num"
                    value={spec.cutPitchMm}
                    onChange={(event) => patchSpec({ cutPitchMm: event.target.value })}
                  />
                </label>
                <label className="quote-dim-cell">
                  <span>Khổ màng</span>
                  <input
                    type="number"
                    min={1}
                    data-testid="quote-spec-web-width"
                    className="num"
                    value={spec.webWidthMm}
                    onChange={(event) => patchSpec({ webWidthMm: event.target.value })}
                  />
                </label>
                <label className="quote-dim-cell">
                  <span>TP</span>
                  <input
                    type="number"
                    min={1}
                    data-testid="quote-spec-finished-width"
                    className="num"
                    value={spec.finishedWidthMm}
                    onChange={(event) => patchSpec({ finishedWidthMm: event.target.value })}
                  />
                </label>
                <span className="sales-hint">
                  mm{" "}
                  {Number(spec.finishedWidthMm) > 0
                    ? `(${Math.floor(Number(spec.webWidthMm) / Number(spec.finishedWidthMm))} làn)`
                    : ""}
                </span>
              </>
            ) : (
              <>
                <label className="quote-dim-cell">
                  <span>Dài</span>
                  <input
                    type="number"
                    min={1}
                    data-testid="quote-spec-length"
                    className="num"
                    value={spec.lengthMm}
                    onChange={(event) => patchSpec({ lengthMm: event.target.value })}
                  />
                </label>
                <label className="quote-dim-cell">
                  <span>Rộng</span>
                  <input
                    type="number"
                    min={1}
                    data-testid="quote-spec-width"
                    className="num"
                    value={spec.widthMm}
                    onChange={(event) => patchSpec({ widthMm: event.target.value })}
                  />
                </label>
                {needsBottomGusset ? (
                  <label className="quote-dim-cell">
                    <span>Đáy</span>
                    <input
                      type="number"
                      min={1}
                      data-testid="quote-spec-bottom-gusset"
                      className="num"
                      value={spec.bottomGussetMm}
                      onChange={(event) => patchSpec({ bottomGussetMm: event.target.value })}
                    />
                  </label>
                ) : null}
                {needsSideGusset ? (
                  <label className="quote-dim-cell">
                    <span>Hông</span>
                    <input
                      type="number"
                      min={1}
                      data-testid="quote-spec-side-gusset"
                      className="num"
                      value={spec.sideGussetMm}
                      onChange={(event) => patchSpec({ sideGussetMm: event.target.value })}
                    />
                  </label>
                ) : null}
                <span className="sales-hint">mm</span>
              </>
            )}
          </div>
          <span className="quote-sep">│</span>
          <label className="quote-dim-cell">
            <span>Dày</span>
            <input
              type="number"
              min={1}
              data-testid="quote-spec-thickness"
              className="num"
              value={spec.thicknessMic}
              onChange={(event) => patchSpec({ thicknessMic: event.target.value })}
            />
            <span className="sales-hint">mic</span>
          </label>
        </div>

        <div className="quote-structure-block">
          {draft.productGroup !== "single_film_pouch" ? (
            <div className="quote-film-bar" role="group" aria-label="Cấu trúc màng">
              {LAMINATED_STRUCTURE_LAYERS.map((layer, idx) => (
                <div key={layer.key} className="quote-film-bar__layer">
                  {idx > 0 ? <span className="quote-sep">│</span> : null}
                  {layer.options.map((opt) => {
                    const active = layerChips[layer.key] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        data-testid={`quote-film-${opt}`}
                        className={`quote-film-chip${active ? " is-on" : ""}`}
                        style={active ? { color: layer.color } : undefined}
                        onClick={() =>
                          patchSpec({
                            materialSpec: toggleLaminatedMaterial(spec.materialSpec, layer.key, opt),
                          })
                        }
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="quote-film-bar" role="group" aria-label="Chất liệu màng đơn">
              {SINGLE_FILM_MATERIALS.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  data-testid={`quote-film-${mat}`}
                  className={`quote-film-chip${spec.materialSpec === mat ? " is-on" : ""}`}
                  style={spec.materialSpec === mat ? { color: "var(--primary)" } : undefined}
                  onClick={() =>
                    patchSpec({ materialSpec: spec.materialSpec === mat ? "" : mat })
                  }
                >
                  {mat}
                </button>
              ))}
            </div>
          )}
          <input type="hidden" data-testid="quote-spec-material" value={spec.materialSpec} />
        </div>

        <div className="quote-spec-detail-block">
          <div className="quote-new-line-row">
            <input
              type="text"
              aria-label="Mô tả hoặc tên sản phẩm"
              data-testid="quote-new-name"
              className="quote-title-input quote-new-name-input"
              placeholder={
                draft.lines.length > 0
                  ? "Tên mẫu in tiếp theo (vd: Túi hủ tiếu)..."
                  : "Mô tả sản phẩm / dùng để làm gì (vd: Túi bún bò khô, thực phẩm sấy)..."
              }
              value={draft.primaryName}
              onChange={(event) => onDraft({ ...draft, primaryName: event.target.value })}
            />

            <div className="quote-boxed-row quote-new-qty-box">
              <span className="quote-boxed-row__label">SL dự kiến:</span>
              <input
                type="number"
                min={qtyMin}
                step={qtyStep}
                aria-label="Số lượng dự kiến"
                data-testid="quote-new-qty"
                className="quote-boxed-row__input num"
                placeholder={allowsDecimalQuantity(draft.productGroup) ? "50" : "1000"}
                value={draft.primaryQty}
                onChange={(event) => onDraft({ ...draft, primaryQty: event.target.value })}
              />
              <span className="quote-boxed-row__unit">{GROUP_UNIT[draft.productGroup]}</span>
            </div>

            <button
              type="button"
              data-testid="quote-add-new-btn"
              className="button button--ghost quote-add-line-btn"
              disabled={draft.primaryName.trim() === ""}
              onClick={addSpecLine}
            >
              + Thêm dòng
            </button>
          </div>
          {resolvedPreviewName ? (
            <div className="sales-hint quote-name-preview">Tên SP sẽ lưu: {resolvedPreviewName}</div>
          ) : null}
        </div>

        {unpricedMatches.length > 0 ? (
          <div className="quote-existing-toggle">
            <button
              type="button"
              className="sales-inline-link"
              data-testid="quote-source-existing"
              onClick={() => setPickExistingOpen((open) => !open)}
            >
              {pickExistingOpen ? "Đóng danh sách chưa giá" : `Chọn SP danh mục chưa giá (${unpricedMatches.length})`}
            </button>
            {pickExistingOpen ? (
              <div className="order-add">
                <select
                  className="field__input"
                  aria-label="Chọn sản phẩm chưa có giá"
                  data-testid="quote-existing-select"
                  value={pickedExisting?.id ?? ""}
                  onChange={(event) => setExistingId(event.target.value)}
                >
                  {unpricedMatches.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={qtyMin}
                  step={qtyStep}
                  aria-label="Số lượng dòng có sẵn"
                  data-testid="quote-existing-qty"
                  className="field__input num"
                  value={existingQty}
                  onChange={(event) => setExistingQty(event.target.value)}
                />
                <button
                  type="button"
                  data-testid="quote-add-existing-btn"
                  className="button"
                  disabled={!pickedExisting}
                  onClick={addExistingLine}
                >
                  Thêm
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {draft.lines.length > 0 ? (
          <table className="order-lines" data-testid="quote-added-lines">
            <thead>
              <tr>
                <th>Mẫu in / Sản phẩm</th>
                <th className="num">{labelFor("field", "quantity")}</th>
                <th className="num">Đơn giá</th>
                <th style={{ width: 32 }}></th>
              </tr>
            </thead>
            <tbody>
              {draft.lines.map((line, index) => {
                const brandSuffix = draft.brand.trim() !== "" ? ` - ${draft.brand.trim()}` : "";
                const shortName = line.productName.endsWith(brandSuffix)
                  ? line.productName.slice(0, -brandSuffix.length)
                  : line.productName;
                return (
                  <tr key={line.key} data-testid={`quote-line-item-${index}`}>
                    <td className="order-line__name">
                      <strong>{shortName}</strong>
                      <span className="quote-line-brand-hidden">{line.productName}</span>
                    </td>
                    <td className="num">
                      {Number(line.quantity) > 0
                        ? quoteQtyLabel(Number(line.quantity) || 0, draft.productGroup)
                        : "Chưa có SL"}
                    </td>
                    <td className="num">
                      <span className="sales-hint">
                        {labelFor("quotation_state", "line_awaits_price")}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <button
                        type="button"
                        className="order-line-remove"
                        aria-label="Xóa dòng xin giá"
                        onClick={() =>
                          onDraft({
                            ...draft,
                            lines: draft.lines.filter((_, at) => at !== index),
                          })
                        }
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : null}

        <div className="quote-media-split">
          <div className="quote-media-left">
            <MediaThumb
              printType={draft.printType}
              designFileKey={draft.designFileKey}
              editable
              onDesignChange={(key) => onDraft({ ...draft, designFileKey: key })}
            />
          </div>

          <textarea
            aria-label="Ghi chú xin giá"
            data-testid="quote-note-input"
            className="quote-note-box"
            rows={5}
            placeholder="Ghi chú thêm (số màu in, số lượng khách cần, yêu cầu giao hàng...)"
            value={draft.note}
            onChange={(event) => onDraft({ ...draft, note: event.target.value })}
          />
        </div>
      </div>

      <div className="drawer-footer drawer-footer--between">
        <button
          type="button"
          className="button button--ghost"
          onClick={onCancel}
          disabled={pending}
        >
          Hủy bỏ
        </button>
        <button
          type="submit"
          data-testid="quote-form-submit"
          className="button button--primary"
          disabled={!canSubmit}
        >
          {mode === "edit" ? "Lưu thay đổi" : "Gửi tính giá →"}
        </button>
      </div>
    </Form>
  );
}
