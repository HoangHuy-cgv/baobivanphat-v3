import { useId, useState, type ReactNode } from "react";
import { Form } from "react-router";

import { PRINT_TYPES, allowsDecimalQuantity, type PrintType, type ProductGroup } from "../model/order.ts";
import { labelFor } from "../../../labels/index.ts";
import { MediaThumb } from "./MediaThumb.tsx";
import type { FrameAlert } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL } from "./labels.ts";
import {
  LAMINATED_STRUCTURE_LAYERS,
  QUOTATION_GROUPS,
  QUOTE_CLOSURE_CHIP_LABEL,
  QUOTE_POUCH_OPTIONS_BY_GROUP,
  QUOTE_POUCH_STYLE_LABEL,
  SINGLE_FILM_MATERIALS,
  allowedClosuresForStyle,
  buildQuotePayload,
  defaultQtyFor,
  defaultSpecForGroup,
  defaultUiClosureForStyle,
  defaultsForStyleClosure,
  emptyQuoteLine,
  exceptionChipsFor,
  isCustomQuoteGroup,
  nameHasBrand,
  needsBottomGusset as hasBottomGusset,
  needsSideGusset as hasSideGusset,
  parseLayerChips,
  quoteQtyLabel,
  toggleLaminatedMaterial,
  uiClosureOf,
  withBrandInName,
  type ExceptionChip,
  type QuoteDraft,
  type QuoteDraftLine,
  type QuoteSpecDraft,
} from "./quotation-frame.ts";
import type { OptionCustomer, OptionProduct } from "./types.ts";

type QuoteChip = {
  key: string;
  label: string;
  testId: string;
  active: boolean;
  onToggle: () => void;
};

function noteHas(note: string, text: string): boolean {
  return note
    .split("\n")
    .map((line) => line.trim())
    .includes(text.trim());
}

function noteAdd(note: string, text: string): string {
  if (noteHas(note, text)) return note;
  const clean = note.replace(/\s+$/, "");
  return clean === "" ? text : `${clean}\n${text}`;
}

function noteRemove(note: string, text: string): string {
  return note
    .split("\n")
    .filter((line) => line.trim() !== text.trim())
    .join("\n")
    .replace(/\s+$/, "");
}

function QuoteChipButton({
  testId,
  active,
  disabled,
  locked,
  onClick,
  children,
}: {
  testId?: string;
  active?: boolean;
  disabled?: boolean;
  locked?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      className={`quote-chip${active ? " is-on" : ""}${locked ? " is-locked" : ""}`}
      disabled={disabled || locked ? true : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function QuoteChipRow({ chips, label }: { chips: QuoteChip[]; label: string }) {
  if (chips.length === 0) return null;
  return (
    <div
      className={`quote-chips-${Math.min(4, Math.max(2, chips.length))}`}
      role="group"
      aria-label={label}
    >
      {chips.map((chip) => (
        <QuoteChipButton
          key={chip.key}
          testId={chip.testId}
          active={chip.active}
          onClick={chip.onToggle}
        >
          {chip.label}
        </QuoteChipButton>
      ))}
    </div>
  );
}

function DimCell({
  label,
  testId,
  value,
  onChange,
  unit,
}: {
  label: string;
  testId: string;
  value: string;
  onChange: (value: string) => void;
  unit?: string;
}) {
  return (
    <div className="quote-dim-cell">
      <input
        type="number"
        min={1}
        aria-label={label}
        placeholder={label}
        data-testid={testId}
        className="num"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {unit ? <span className="sales-hint">{unit}</span> : null}
    </div>
  );
}

function exceptionChips(
  draft: QuoteDraft,
  onToggle: (chip: ExceptionChip) => void,
): QuoteChip[] {
  const uiClosure = uiClosureOf(draft.spec);
  return exceptionChipsFor(draft.productGroup, draft.spec.pouchStyle, uiClosure).map((chip) => ({
    key: chip.key,
    label: chip.label,
    testId: chip.testId,
    active: noteHas(draft.note, chip.note),
    onToggle: () => onToggle(chip),
  }));
}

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
    onDraft({
      ...draft,
      productGroup: group,
      printType: nextPrint,
      primaryQty: defaultQtyFor(group),
      spec: defaultSpecForGroup(group),
    });
  }

  function switchPouchStyle(style: string) {
    const current = uiClosureOf(spec);
    const allowed = allowedClosuresForStyle(style);
    const nextUi = allowed.includes(current) ? current : defaultUiClosureForStyle(style);
    patchSpec({ pouchStyle: style, ...defaultsForStyleClosure(draft.productGroup, style, nextUi) });
  }

  function toggleException(chip: ExceptionChip) {
    const active = noteHas(draft.note, chip.note);
    const patch = active ? chip.off : chip.on;
    const nextSpec = { ...draft.spec };
    if (patch.closure !== undefined) nextSpec.closure = patch.closure;
    if (patch.spoutMm !== undefined) nextSpec.spoutMm = patch.spoutMm;
    if (patch.sealType !== undefined) nextSpec.sealType = patch.sealType;
    if (patch.handleType !== undefined) nextSpec.handleType = patch.handleType;
    if (patch.toggleFeature) {
      nextSpec.features = nextSpec.features.includes(patch.toggleFeature)
        ? nextSpec.features.filter((entry) => entry !== patch.toggleFeature)
        : [...nextSpec.features, patch.toggleFeature];
    }
    onDraft({
      ...draft,
      note: active ? noteRemove(draft.note, chip.note) : noteAdd(draft.note, chip.note),
      spec: nextSpec,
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
      ...emptyQuoteLine(draft.productGroup),
      productName: finalName,
      quantity: draft.primaryQty.trim() || defaultQtyFor(draft.productGroup),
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
      quantity: existingQty.trim() || defaultQtyFor(draft.productGroup),
    };
    onDraft({ ...draft, lines: [...draft.lines, entry] });
    setExistingQty(defaultQtyFor(draft.productGroup));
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
  const uiClosure = uiClosureOf(spec);
  const closureChips: QuoteChip[] =
    draft.productGroup === "laminated_pouch"
      ? allowedClosuresForStyle(spec.pouchStyle).map((key) => ({
          key,
          label: QUOTE_CLOSURE_CHIP_LABEL[key] ?? key,
          testId: `quote-closure-${key}`,
          active: uiClosure === key,
          onToggle: () =>
            patchSpec({ ...defaultsForStyleClosure(draft.productGroup, spec.pouchStyle, key) }),
        }))
      : [];
  const chips: QuoteChip[] =
    draft.productGroup === "laminated_roll" ? [] : exceptionChips(draft, toggleException);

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

          <div className="quote-brand-cell">
            <input
              type="text"
              aria-label="Thương hiệu xin giá"
              data-testid="quote-brand-input"
              className="field__input"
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
            <QuoteChipButton
              key={group}
              testId={`quote-group-${group}`}
              active={draft.productGroup === group}
              disabled={groupsLocked && draft.productGroup !== group}
              onClick={() => switchGroup(group)}
            >
              {GROUP_LABEL[group]}
            </QuoteChipButton>
          ))}
        </div>

        {draft.productGroup !== "laminated_roll" ? (
          <>
            <div className="quote-chips-3" role="group" aria-label={labelFor("field", "pouch_style")}>
              {pouchOptions.map((style) => (
                <QuoteChipButton
                  key={style}
                  testId={`quote-style-${style}`}
                  active={spec.pouchStyle === style}
                  onClick={() => switchPouchStyle(style)}
                >
                  {QUOTE_POUCH_STYLE_LABEL[style] ?? style}
                </QuoteChipButton>
              ))}
              {Array.from({ length: Math.max(0, 6 - pouchOptions.length) }).map((_, idx) => (
                <QuoteChipButton key={`lock-style-${idx}`} locked>
                  ---
                </QuoteChipButton>
              ))}
            </div>

            <QuoteChipRow chips={closureChips} label={labelFor("field", "closure")} />
          </>
        ) : null}

        <div className="quote-chips-4" role="group" aria-label="Kiểu in xin giá">
          {PRINT_TYPES.map((printType) => (
            <QuoteChipButton
              key={printType}
              testId={`quote-print-${printType}`}
              active={draft.printType === printType}
              disabled={groupsLocked && draft.printType !== printType}
              onClick={() => switchPrint(printType)}
            >
              {PRINT_TYPE_LABEL[printType]}
            </QuoteChipButton>
          ))}
        </div>

        {draft.printType === "rotogravure" ? (
          <div className="quote-roto-block" data-testid="quote-roto-tooling">
            <div className="quote-chips-2">
              <QuoteChipButton
                testId="quote-has-cyl-true"
                active={draft.hasCylinder}
                onClick={() => onDraft({ ...draft, hasCylinder: true })}
              >
                Đã có trục
              </QuoteChipButton>
              <QuoteChipButton
                testId="quote-has-cyl-false"
                active={!draft.hasCylinder}
                onClick={() => onDraft({ ...draft, hasCylinder: false })}
              >
                Chưa có trục
              </QuoteChipButton>
            </div>
            {!draft.hasCylinder ? (
              <div className="quote-inline-unit quote-color-count-row">
                <input
                  type="number"
                  min={1}
                  step={1}
                  aria-label="Số màu"
                  data-testid="quote-color-count"
                  className="quote-inline-unit__input num"
                  placeholder="Số màu"
                  value={draft.colorCount}
                  onChange={(event) => onDraft({ ...draft, colorCount: event.target.value })}
                />
                <span className="quote-inline-unit__unit">{labelFor("field", "colour_count_suffix")}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="quote-dim-bar">
          <div className="quote-dim-bar__group">
            {draft.productGroup === "laminated_roll" ? (
              <>
                <DimCell
                  label="Cắt"
                  testId="quote-spec-cut-pitch"
                  value={spec.cutPitchMm}
                  onChange={(cutPitchMm) => patchSpec({ cutPitchMm })}
                />
                <DimCell
                  label="Khổ màng"
                  testId="quote-spec-web-width"
                  value={spec.webWidthMm}
                  onChange={(webWidthMm) => patchSpec({ webWidthMm })}
                />
                <DimCell
                  label="TP"
                  testId="quote-spec-finished-width"
                  value={spec.finishedWidthMm}
                  onChange={(finishedWidthMm) => patchSpec({ finishedWidthMm })}
                />
                <span className="sales-hint">
                  mm{" "}
                  {Number(spec.finishedWidthMm) > 0
                    ? `(${Math.floor(Number(spec.webWidthMm) / Number(spec.finishedWidthMm))} làn)`
                    : ""}
                </span>
              </>
            ) : (
              <>
                <DimCell
                  label="Dài"
                  testId="quote-spec-length"
                  value={spec.lengthMm}
                  onChange={(lengthMm) => patchSpec({ lengthMm })}
                />
                <DimCell
                  label="Rộng"
                  testId="quote-spec-width"
                  value={spec.widthMm}
                  onChange={(widthMm) => patchSpec({ widthMm })}
                />
                {needsBottomGusset ? (
                  <DimCell
                    label="Đáy"
                    testId="quote-spec-bottom-gusset"
                    value={spec.bottomGussetMm}
                    onChange={(bottomGussetMm) => patchSpec({ bottomGussetMm })}
                  />
                ) : null}
                {needsSideGusset ? (
                  <DimCell
                    label="Hông"
                    testId="quote-spec-side-gusset"
                    value={spec.sideGussetMm}
                    onChange={(sideGussetMm) => patchSpec({ sideGussetMm })}
                  />
                ) : null}
                <span className="sales-hint">mm</span>
              </>
            )}
          </div>
          <span className="quote-sep">│</span>
          <DimCell
            label="Dày"
            testId="quote-spec-thickness"
            value={spec.thicknessMic}
            onChange={(thicknessMic) => patchSpec({ thicknessMic })}
            unit="mic"
          />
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

            <div className="quote-inline-unit quote-new-qty-box">
              <input
                type="number"
                min={qtyMin}
                step={qtyStep}
                aria-label="Số lượng dự kiến"
                data-testid="quote-new-qty"
                className="quote-inline-unit__input num"
                placeholder={defaultQtyFor(draft.productGroup)}
                value={draft.primaryQty}
                onChange={(event) => onDraft({ ...draft, primaryQty: event.target.value })}
              />
              <span className="quote-inline-unit__unit">{GROUP_UNIT[draft.productGroup]}</span>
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
                <th className="num">{labelFor("field", "unit_price")}</th>
                <th className="num" style={{ width: 32 }}></th>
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
                    <td className="num">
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

        {chips.length > 0 ? (
          <QuoteChipRow chips={chips} label={labelFor("field", "exception_chips")} />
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

      <div className="drawer-footer">
        <button
          type="button"
          className="button button--ghost"
          onClick={onCancel}
          disabled={pending}
        >
          {labelFor("action", "cancel")}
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
