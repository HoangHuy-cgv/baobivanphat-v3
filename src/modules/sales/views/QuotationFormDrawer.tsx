import { useId, useState } from "react";
import { Form } from "react-router";

import { PRINT_TYPES, allowsDecimalQuantity, type PrintType, type ProductGroup } from "../model/order.ts";
import type { FrameAlert } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL } from "./labels.ts";
import {
  LAMINATED_STRUCTURE_LAYERS,
  QUOTATION_GROUPS,
  QUOTE_CLOSURE_LABEL,
  QUOTE_FEATURE_LABEL,
  QUOTE_POUCH_OPTIONS_BY_GROUP,
  QUOTE_POUCH_STYLE_LABEL,
  QUOTE_SEAL_TYPE_LABEL,
  SINGLE_FILM_MATERIALS,
  allowedClosuresForStyle,
  allowedFeaturesForSpec,
  allowedHandlesForStyle,
  allowedSealsForStyle,
  buildQuotePayload,
  defaultSpecForGroup,
  emptyQuoteLine,
  formatQuoteSizeSummary,
  nameHasBrand,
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

  const isCustomGroup =
    draft.productGroup === "laminated_pouch" || draft.productGroup === "laminated_roll";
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
  const closures = allowedClosuresForStyle(spec.pouchStyle);
  const seals = allowedSealsForStyle(spec.pouchStyle);
  const handles = allowedHandlesForStyle(spec.pouchStyle);
  const allowedFeatures = allowedFeaturesForSpec(draft.productGroup, spec.pouchStyle);
  const needsBottomGusset =
    spec.pouchStyle === "stand_up_pouch" || spec.pouchStyle === "flat_bottom_pouch";
  const needsSideGusset =
    spec.pouchStyle === "side_gusset" ||
    spec.pouchStyle === "flat_bottom_pouch" ||
    spec.pouchStyle === "quad_seal";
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
    (draft.lines.length > 0 || (draft.primaryName.trim() !== "" && Number(draft.primaryQty) > 0));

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

        <input
          type="text"
          aria-label="Mô tả hoặc tên sản phẩm"
          data-testid="quote-new-name"
          className="quote-title-input"
          placeholder={
            isCustomGroup && draft.lines.length > 0
              ? "Tên mẫu in tiếp theo (vd: Túi hủ tiếu)..."
              : "Mô tả sản phẩm (ví dụ: Túi cà phê 500g)..."
          }
          value={draft.primaryName}
          onChange={(event) => onDraft({ ...draft, primaryName: event.target.value })}
        />
        {resolvedPreviewName ? (
          <div className="sales-hint quote-name-preview">Tên SP sẽ lưu: {resolvedPreviewName}</div>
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
                {customer.code} — {customer.name}
              </option>
            ))}
          </select>

          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">Thương hiệu:</span>
            <input
              type="text"
              aria-label="Thương hiệu xin giá"
              data-testid="quote-brand-input"
              className="quote-boxed-row__input"
              list={customerBrands.length > 0 ? brandListId : undefined}
              placeholder={isCustomGroup ? "Bắt buộc..." : "Nhãn hiệu..."}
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
            <div className="quote-chips-3" role="group" aria-label="Kiểu túi">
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

            <div className="quote-chips-3" role="group" aria-label="Kiểu đóng miệng">
              {closures.map((closure) => (
                <button
                  key={closure}
                  type="button"
                  data-testid={`quote-closure-${closure}`}
                  className={`quote-chip${spec.closure === closure ? " is-on" : ""}`}
                  onClick={() => patchSpec({ closure })}
                >
                  {QUOTE_CLOSURE_LABEL[closure] ?? closure}
                </button>
              ))}
              {Array.from({ length: Math.max(0, 3 - closures.length) }).map((_, idx) => (
                <button key={`lock-cls-${idx}`} type="button" className="quote-chip is-locked" disabled>
                  ---
                </button>
              ))}
            </div>

            {seals.length > 1 || handles.includes("fit_handle") || allowedFeatures.length > 0 ? (
              <div className="quote-chips-wrap" role="group" aria-label="Kiểu hàn và phụ kiện">
                {seals.length > 1
                  ? seals.map((seal) => (
                      <button
                        key={seal}
                        type="button"
                        data-testid={`quote-seal-${seal}`}
                        className={`quote-chip quote-chip--sm${spec.sealType === seal ? " is-on" : ""}`}
                        onClick={() => patchSpec({ sealType: seal })}
                      >
                        {QUOTE_SEAL_TYPE_LABEL[seal]}
                      </button>
                    ))
                  : null}
                {handles.includes("fit_handle") ? (
                  <button
                    type="button"
                    data-testid="quote-handle-fit"
                    className={`quote-chip quote-chip--sm${spec.handleType === "fit_handle" ? " is-on" : ""}`}
                    onClick={() =>
                      patchSpec({ handleType: spec.handleType === "fit_handle" ? "none" : "fit_handle" })
                    }
                  >
                    Dập quai
                  </button>
                ) : null}
                {allowedFeatures.map((feat) => {
                  const active = spec.features.includes(feat);
                  return (
                    <button
                      key={feat}
                      type="button"
                      data-testid={`quote-feature-${feat}`}
                      className={`quote-chip quote-chip--sm${active ? " is-on" : ""}`}
                      onClick={() =>
                        patchSpec({
                          features: active
                            ? spec.features.filter((entry) => entry !== feat)
                            : [...spec.features, feat],
                        })
                      }
                    >
                      {QUOTE_FEATURE_LABEL[feat] ?? feat}
                    </button>
                  );
                })}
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
          <div className="quote-chips-2" data-testid="quote-roto-tooling">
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
                        style={active ? { borderColor: layer.color, color: layer.color } : undefined}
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
            <div className="quote-chips-5" role="group" aria-label="Chất liệu màng đơn">
              {SINGLE_FILM_MATERIALS.map((mat) => (
                <button
                  key={mat}
                  type="button"
                  data-testid={`quote-film-${mat}`}
                  className={`quote-chip${spec.materialSpec === mat ? " is-on" : ""}`}
                  onClick={() =>
                    patchSpec({ materialSpec: spec.materialSpec === mat ? "" : mat })
                  }
                >
                  {mat}
                </button>
              ))}
            </div>
          )}
          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">Chất liệu:</span>
            <input
              type="text"
              aria-label="Chất liệu cấu trúc màng"
              data-testid="quote-spec-material"
              className="quote-boxed-row__input"
              placeholder="Vd: PET / MPET / PE Sữa"
              value={spec.materialSpec}
              onChange={(event) => patchSpec({ materialSpec: event.target.value })}
            />
          </div>
        </div>

        <div
          className={
            draft.printType === "rotogravure" && !draft.hasCylinder
              ? "quote-qty-grid"
              : "quote-qty-single"
          }
        >
          {draft.printType === "rotogravure" && !draft.hasCylinder ? (
            <div className="quote-boxed-row">
              <span className="quote-boxed-row__label">Số màu:</span>
              <input
                type="number"
                min={1}
                step={1}
                aria-label="Số màu"
                data-testid="quote-color-count"
                className="quote-boxed-row__input num"
                value={draft.colorCount}
                onChange={(event) => onDraft({ ...draft, colorCount: event.target.value })}
              />
              <span className="quote-boxed-row__unit">màu</span>
            </div>
          ) : null}

          <div className="quote-boxed-row">
            <span className="quote-boxed-row__label">SL đặt:</span>
            <input
              type="number"
              min={qtyMin}
              step={qtyStep}
              aria-label="Số lượng dự kiến"
              data-testid="quote-new-qty"
              className="quote-boxed-row__input num"
              value={draft.primaryQty}
              onChange={(event) => onDraft({ ...draft, primaryQty: event.target.value })}
            />
            <span className="quote-boxed-row__unit">{GROUP_UNIT[draft.productGroup]}</span>
          </div>

          <button
            type="button"
            data-testid="quote-add-new-btn"
            className="button"
            disabled={draft.primaryName.trim() === ""}
            onClick={addSpecLine}
          >
            + Thêm dòng
          </button>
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
                      {item.code} — {item.name}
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
          <div className="quote-added-list" data-testid="quote-added-lines">
            {draft.lines.map((line, index) => (
              <div key={line.key} className="sales-doc-row" data-testid={`quote-line-item-${index}`}>
                <div>
                  <strong>{line.productName}</strong>
                  <span className="sales-hint">
                    {" "}
                    · {quoteQtyLabel(Number(line.quantity) || 0, draft.productGroup)}
                    {!isCustomGroup ? ` · ${formatQuoteSizeSummary(line, draft.productGroup)}` : ""}
                  </span>
                </div>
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
              </div>
            ))}
          </div>
        ) : null}

        <div className="quote-media-split">
          <div className="quote-media-left">
            <div className="order-thumb quote-media-thumb">
              {draft.printType === "no_print" ? (
                <span className="sales-hint">Không in</span>
              ) : draft.designFileKey ? (
                <span>{draft.designFileKey}</span>
              ) : (
                <span className="sales-hint">Hình chụp / mẫu</span>
              )}
            </div>
            {draft.printType !== "no_print" ? (
              <input
                type="text"
                aria-label="Tệp thiết kế xin giá"
                data-testid="quote-design-input"
                className="field__input"
                placeholder="design/mau.png"
                value={draft.designFileKey}
                onChange={(event) => onDraft({ ...draft, designFileKey: event.target.value })}
              />
            ) : null}
          </div>

          <textarea
            aria-label="Ghi chú xin giá"
            data-testid="quote-note-input"
            className="quote-note-box"
            rows={5}
            placeholder="Ghi chú thêm (yêu cầu bổ sung, tiến độ giao...)"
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
