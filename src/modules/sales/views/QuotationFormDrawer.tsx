import { useId, useState } from "react";
import { Form } from "react-router";

import {
  PRINT_TYPES,
  PRODUCT_GROUPS,
  allowsDecimalQuantity,
  type PrintType,
  type ProductGroup,
} from "../model/order.ts";
import type { FrameAlert } from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, PRINT_TYPE_LABEL } from "./labels.ts";
import {
  QUOTE_CLOSURE_LABEL,
  QUOTE_FEATURE_LABEL,
  QUOTE_HANDLE_LABEL,
  QUOTE_POUCH_STYLE_LABEL,
  QUOTE_SEAL_TYPE_LABEL,
  buildQuotePayload,
  emptyQuoteLine,
  formatQuoteSpecSummary,
  quoteQtyLabel,
  type QuoteDraft,
  type QuoteDraftLine,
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
  const [lineSource, setLineSource] = useState<"new" | "existing">(() =>
    draft.productGroup === "tui_ngcs" ? "existing" : "new",
  );
  const [lineForm, setLineForm] = useState<QuoteDraftLine>(() => emptyQuoteLine(draft.productGroup));
  const [existingId, setExistingId] = useState("");
  const [existingQty, setExistingQty] = useState("1000");

  const isCustomGroup =
    draft.productGroup === "laminated_pouch" || draft.productGroup === "laminated_roll";
  const isTuiNgcs = draft.productGroup === "tui_ngcs";
  const effectiveSource = isTuiNgcs ? "existing" : lineSource;
  const groupsLocked = draft.lines.length > 0;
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

  function switchGroup(group: ProductGroup) {
    if (groupsLocked) return;
    const nextPrint: PrintType = group === "tui_ngcs" ? "silk_screen" : draft.printType;
    if (group === "tui_ngcs") setLineSource("existing");
    setLineForm(emptyQuoteLine(group));
    onDraft({ ...draft, productGroup: group, printType: nextPrint });
  }

  function switchPrint(printType: PrintType) {
    if (groupsLocked) return;
    onDraft({
      ...draft,
      printType,
      designFileKey: printType === "no_print" ? "" : draft.designFileKey,
    });
  }

  function addExistingLine() {
    if (!pickedExisting) return;
    const entry: QuoteDraftLine = {
      ...emptyQuoteLine(draft.productGroup),
      productId: pickedExisting.id,
      productName: pickedExisting.name,
      quantity: existingQty.trim() || "100",
    };
    onDraft({ ...draft, lines: [...draft.lines, entry] });
    setExistingQty(allowsDecimalQuantity(draft.productGroup) ? "50" : "1000");
  }

  function addNewSpecLine() {
    if (lineForm.productName.trim() === "") return;
    onDraft({ ...draft, lines: [...draft.lines, { ...lineForm, key: `ql-${Date.now()}-${Math.random()}` }] });
    setLineForm(emptyQuoteLine(draft.productGroup));
  }

  const needsBottomGusset =
    lineForm.pouchStyle === "stand_up_pouch" || lineForm.pouchStyle === "flat_bottom_pouch";
  const needsSideGusset =
    lineForm.pouchStyle === "side_gusset" ||
    lineForm.pouchStyle === "flat_bottom_pouch" ||
    lineForm.pouchStyle === "quad_seal";
  const qtyStep = allowsDecimalQuantity(draft.productGroup) ? "any" : "1";

  return (
    <Form method="post" className="order-create">
      <input type="hidden" name="intent" value={mode === "edit" ? "update-quote" : "create-quote"} />
      {draft.quotationId ? <input type="hidden" name="id" value={draft.quotationId} /> : null}
      <input type="hidden" name="payload" value={buildQuotePayload(draft)} />

      <div className="drawer-form__body">
        {alert ? (
          <div role="alert" className="sales-alert" data-testid="quote-form-alert">
            {alert.text}
          </div>
        ) : null}

        <div className="order-pair">
          <label className="field">
            <span className="field__label">Khách hàng</span>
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
          </label>

          {!isCustomGroup ? (
            <label className="field">
              <span className="field__label">Thương hiệu (nếu có)</span>
              <input
                type="text"
                className="field__input"
                aria-label="Thương hiệu xin giá"
                data-testid="quote-brand-input"
                list={customerBrands.length > 0 ? brandListId : undefined}
                placeholder="Bắt buộc khi chuyển đơn"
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
            </label>
          ) : (
            <div />
          )}
        </div>

        <div className="field">
          <span className="field__label">
            Nhóm hàng
            {groupsLocked ? <span className="sales-hint"> · Đã khóa theo dòng 1</span> : null}
          </span>
          <div className="order-choices" role="group" aria-label="Nhóm hàng xin giá">
            {PRODUCT_GROUPS.map((group) => (
              <button
                key={group}
                type="button"
                data-testid={`quote-group-${group}`}
                className={draft.productGroup === group ? "is-on" : ""}
                disabled={groupsLocked && draft.productGroup !== group}
                onClick={() => switchGroup(group)}
              >
                {GROUP_LABEL[group]}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field__label">Kiểu in</span>
          <div className="order-choices" role="group" aria-label="Kiểu in xin giá">
            {PRINT_TYPES.map((printType) => (
              <button
                key={printType}
                type="button"
                data-testid={`quote-print-${printType}`}
                className={draft.printType === printType ? "is-on" : ""}
                disabled={
                  (groupsLocked && draft.printType !== printType) ||
                  (isTuiNgcs && printType !== "silk_screen")
                }
                onClick={() => switchPrint(printType)}
              >
                {PRINT_TYPE_LABEL[printType]}
              </button>
            ))}
          </div>
        </div>

        {draft.printType === "rotogravure" ? (
          <div className="order-pair" data-testid="quote-roto-tooling">
            <div className="field">
              <span className="field__label">Trạng thái trục in</span>
              <div className="order-choices">
                <button
                  type="button"
                  data-testid="quote-has-cyl-false"
                  className={!draft.hasCylinder ? "is-on" : ""}
                  onClick={() => onDraft({ ...draft, hasCylinder: false })}
                >
                  Chưa có trục
                </button>
                <button
                  type="button"
                  data-testid="quote-has-cyl-true"
                  className={draft.hasCylinder ? "is-on" : ""}
                  onClick={() => onDraft({ ...draft, hasCylinder: true })}
                >
                  Đã có trục
                </button>
              </div>
            </div>
            <label className="field">
              <span className="field__label">
                Số màu {!draft.hasCylinder ? "(bắt buộc)" : "(tuỳ chọn)"}
              </span>
              <input
                type="number"
                min={1}
                step={1}
                aria-label="Số màu"
                data-testid="quote-color-count"
                className="field__input num"
                value={draft.colorCount}
                onChange={(event) => onDraft({ ...draft, colorCount: event.target.value })}
              />
            </label>
          </div>
        ) : null}

        {draft.lines.length > 0 ? (
          <div className="quote-line-card" data-testid="quote-added-lines">
            <span className="field__label">Các dòng xin giá ({draft.lines.length})</span>
            {draft.lines.map((line, index) => (
              <div key={line.key} className="sales-doc-row" data-testid={`quote-line-item-${index}`}>
                <div>
                  <strong>{line.productName}</strong>
                  <div className="sales-hint">
                    {quoteQtyLabel(Number(line.quantity) || 0, draft.productGroup)}
                    {line.productId ? " · Sản phẩm danh mục" : ` · ${formatQuoteSpecSummary(line, draft.productGroup)}`}
                  </div>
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

        <div className="quote-line-card" data-testid="quote-line-builder">
          <div className="order-choices">
            {!isTuiNgcs ? (
              <button
                type="button"
                data-testid="quote-source-new"
                className={effectiveSource === "new" ? "is-on" : ""}
                onClick={() => setLineSource("new")}
              >
                Quy cách mới
              </button>
            ) : null}
            <button
              type="button"
              data-testid="quote-source-existing"
              className={effectiveSource === "existing" ? "is-on" : ""}
              onClick={() => setLineSource("existing")}
            >
              Sản phẩm danh mục chưa có giá ({unpricedMatches.length})
            </button>
          </div>

          {effectiveSource === "existing" ? (
            <div className="order-add">
              <select
                className="field__input"
                aria-label="Chọn sản phẩm chưa có giá"
                data-testid="quote-existing-select"
                value={pickedExisting?.id ?? ""}
                onChange={(event) => setExistingId(event.target.value)}
              >
                {unpricedMatches.length === 0 ? (
                  <option value="">Không có sản phẩm chưa có giá phù hợp</option>
                ) : (
                  unpricedMatches.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} — {item.name}
                    </option>
                  ))
                )}
              </select>
              <input
                type="number"
                min="0.000001"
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
                Thêm dòng
              </button>
            </div>
          ) : (
            <>
              <div className="order-pair">
                <label className="field">
                  <span className="field__label">Tên sản phẩm mới</span>
                  <input
                    type="text"
                    className="field__input"
                    aria-label="Tên sản phẩm xin giá"
                    data-testid="quote-new-name"
                    placeholder="Vd: Túi cà phê 500g khách A"
                    value={lineForm.productName}
                    onChange={(event) =>
                      setLineForm({ ...lineForm, productName: event.target.value })
                    }
                  />
                </label>
                <label className="field">
                  <span className="field__label">
                    Số lượng dự kiến ({GROUP_UNIT[draft.productGroup]})
                  </span>
                  <input
                    type="number"
                    min="0.000001"
                    step={qtyStep}
                    aria-label="Số lượng dự kiến"
                    data-testid="quote-new-qty"
                    className="field__input num"
                    value={lineForm.quantity}
                    onChange={(event) =>
                      setLineForm({ ...lineForm, quantity: event.target.value })
                    }
                  />
                </label>
              </div>

              {draft.productGroup === "laminated_roll" ? (
                <div className="quote-spec-grid">
                  <label className="field">
                    <span className="field__label">Bước cắt (mm)</span>
                    <input
                      type="number"
                      min={1}
                      data-testid="quote-spec-cut-pitch"
                      className="field__input num"
                      value={lineForm.cutPitchMm}
                      onChange={(event) =>
                        setLineForm({ ...lineForm, cutPitchMm: event.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    <span className="field__label">Khổ màng (mm)</span>
                    <input
                      type="number"
                      min={1}
                      data-testid="quote-spec-web-width"
                      className="field__input num"
                      value={lineForm.webWidthMm}
                      onChange={(event) =>
                        setLineForm({ ...lineForm, webWidthMm: event.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    <span className="field__label">Khổ thành phẩm (mm)</span>
                    <input
                      type="number"
                      min={1}
                      data-testid="quote-spec-finished-width"
                      className="field__input num"
                      value={lineForm.finishedWidthMm}
                      onChange={(event) =>
                        setLineForm({ ...lineForm, finishedWidthMm: event.target.value })
                      }
                    />
                  </label>
                  <div className="field">
                    <span className="field__label">Số làn tính</span>
                    <span className="sales-readonly-box num">
                      {Number(lineForm.finishedWidthMm) > 0
                        ? `${Math.floor(Number(lineForm.webWidthMm) / Number(lineForm.finishedWidthMm))} làn`
                        : "—"}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="quote-spec-grid">
                    <label className="field">
                      <span className="field__label">Kiểu túi</span>
                      <select
                        className="field__input"
                        data-testid="quote-spec-pouch-style"
                        value={lineForm.pouchStyle}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, pouchStyle: event.target.value })
                        }
                      >
                        {Object.entries(QUOTE_POUCH_STYLE_LABEL).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span className="field__label">Kiểu hàn</span>
                      <select
                        className="field__input"
                        data-testid="quote-spec-seal-type"
                        value={lineForm.sealType}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, sealType: event.target.value })
                        }
                      >
                        {Object.entries(QUOTE_SEAL_TYPE_LABEL).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span className="field__label">Đóng miệng</span>
                      <select
                        className="field__input"
                        data-testid="quote-spec-closure"
                        value={lineForm.closure}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, closure: event.target.value })
                        }
                      >
                        {Object.entries(QUOTE_CLOSURE_LABEL).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span className="field__label">Quai</span>
                      <select
                        className="field__input"
                        data-testid="quote-spec-handle"
                        value={lineForm.handleType}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, handleType: event.target.value })
                        }
                      >
                        {Object.entries(QUOTE_HANDLE_LABEL).map(([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span className="field__label">Dài (mm)</span>
                      <input
                        type="number"
                        min={1}
                        data-testid="quote-spec-length"
                        className="field__input num"
                        value={lineForm.lengthMm}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, lengthMm: event.target.value })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Rộng (mm)</span>
                      <input
                        type="number"
                        min={1}
                        data-testid="quote-spec-width"
                        className="field__input num"
                        value={lineForm.widthMm}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, widthMm: event.target.value })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field__label">Độ dày (µm)</span>
                      <input
                        type="number"
                        min={1}
                        data-testid="quote-spec-thickness"
                        className="field__input num"
                        value={lineForm.thicknessMic}
                        onChange={(event) =>
                          setLineForm({ ...lineForm, thicknessMic: event.target.value })
                        }
                      />
                    </label>
                    {needsBottomGusset ? (
                      <label className="field">
                        <span className="field__label">Đáy đứng (mm)</span>
                        <input
                          type="number"
                          min={1}
                          data-testid="quote-spec-bottom-gusset"
                          className="field__input num"
                          value={lineForm.bottomGussetMm}
                          onChange={(event) =>
                            setLineForm({ ...lineForm, bottomGussetMm: event.target.value })
                          }
                        />
                      </label>
                    ) : null}
                    {needsSideGusset ? (
                      <label className="field">
                        <span className="field__label">Xếp hông (mm)</span>
                        <input
                          type="number"
                          min={1}
                          data-testid="quote-spec-side-gusset"
                          className="field__input num"
                          value={lineForm.sideGussetMm}
                          onChange={(event) =>
                            setLineForm({ ...lineForm, sideGussetMm: event.target.value })
                          }
                        />
                      </label>
                    ) : null}
                  </div>
                  <div className="quote-feature-row">
                    {Object.entries(QUOTE_FEATURE_LABEL)
                      .filter(
                        ([key]) =>
                          !(draft.productGroup === "single_film_pouch" && key === "tag"),
                      )
                      .map(([key, label]) => (
                        <label key={key}>
                          <input
                            type="checkbox"
                            checked={lineForm.features.includes(key)}
                            onChange={(event) => {
                              const next = event.target.checked
                                ? [...lineForm.features, key]
                                : lineForm.features.filter((entry) => entry !== key);
                              setLineForm({ ...lineForm, features: next });
                            }}
                          />{" "}
                          {label}
                        </label>
                      ))}
                  </div>
                </>
              )}

              <div>
                <button
                  type="button"
                  data-testid="quote-add-new-btn"
                  className="button"
                  disabled={lineForm.productName.trim() === ""}
                  onClick={addNewSpecLine}
                >
                  Thêm dòng quy cách
                </button>
              </div>
            </>
          )}
        </div>

        {draft.printType !== "no_print" ? (
          <label className="field">
            <span className="field__label">Tệp thiết kế mẫu</span>
            <input
              type="text"
              className="field__input"
              aria-label="Tệp thiết kế xin giá"
              data-testid="quote-design-input"
              placeholder="Vd: design-tui-ca-phe.png"
              value={draft.designFileKey}
              onChange={(event) => onDraft({ ...draft, designFileKey: event.target.value })}
            />
          </label>
        ) : null}

        <label className="field">
          <span className="field__label">Ghi chú</span>
          <input
            type="text"
            className="field__input"
            aria-label="Ghi chú xin giá"
            data-testid="quote-note-input"
            value={draft.note}
            onChange={(event) => onDraft({ ...draft, note: event.target.value })}
          />
        </label>
      </div>

      <div className="drawer-footer">
        <button
          type="button"
          className="button button--ghost"
          onClick={onCancel}
          disabled={pending}
        >
          Hủy
        </button>
        <button
          type="submit"
          data-testid="quote-form-submit"
          className="button button--primary"
          disabled={pending || draft.lines.length === 0 || draft.customerId === ""}
        >
          Lưu phiếu xin giá
        </button>
      </div>
    </Form>
  );
}
