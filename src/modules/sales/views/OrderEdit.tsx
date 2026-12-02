import { Fragment, useId, useState } from "react";
import { Form } from "react-router";

import type { Role } from "../../access/public.ts";
import { labelFor } from "../../../labels/index.ts";
import {
  ORDER_TYPES,
  PRODUCT_GROUPS,
  allowsDecimalQuantity,
  isCustomOwnedGroup,
  type OrderType,
  type ProductGroup,
} from "../model/order.ts";
import {
  createFormFields,
  createPreview,
  draftLinesGroupAndPrint,
  draftToolAmount,
  editFormFields,
  formatAmount,
  type CreateDraft,
  type CreateLine,
  type EditDraft,
  type EditLine,
  type FrameAlert,
} from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT, ORDER_TYPE_LABEL, PRINT_TYPE_LABEL } from "./labels.ts";
import { designFileUrl, isDesignPdf, isStoredDesignFile, uploadDesignFile } from "./MediaThumb.tsx";
import type { OptionCustomer, OptionProduct } from "./types.ts";

function isCustomGroup(group: ProductGroup | null): boolean {
  return group !== null && isCustomOwnedGroup(group);
}

function formatFormattedNumber(raw: string, allowDecimal: boolean): string {
  if (raw === "") return "";
  if (!allowDecimal) {
    const digits = raw.replace(/\D/g, "");
    if (digits === "") return "";
    return Number(digits).toLocaleString("vi-VN");
  }
  const hasTrailingDot = raw.endsWith(".");
  const [intPart = "", decPart] = raw.split(".");
  const cleanInt = intPart.replace(/\D/g, "");
  const formattedInt = cleanInt === "" ? "" : Number(cleanInt).toLocaleString("vi-VN");
  if (decPart !== undefined) {
    return `${formattedInt || "0"},${decPart.replace(/\D/g, "")}`;
  }
  return hasTrailingDot ? `${formattedInt || "0"},` : formattedInt;
}

function parseFormattedNumber(input: string, allowDecimal: boolean): string {
  if (input === "") return "";
  if (!allowDecimal) {
    return input.replace(/\D/g, "");
  }
  if (input.includes(",")) {
    const [intPart = "", ...rest] = input.split(",");
    const cleanInt = intPart.replace(/\D/g, "");
    const cleanDec = rest.join("").replace(/\D/g, "");
    return cleanDec === "" && input.endsWith(",") ? `${cleanInt}.` : `${cleanInt}.${cleanDec}`;
  }
  const dotParts = input.split(".");
  if (dotParts.length === 2 && dotParts[1]!.length !== 3) {
    const cleanInt = dotParts[0]!.replace(/\D/g, "");
    const cleanDec = dotParts[1]!.replace(/\D/g, "");
    return `${cleanInt}.${cleanDec}`;
  }
  return input.replace(/\D/g, "");
}

type SharedFormBase = {
  role: Role;
  customers: OptionCustomer[];
  products: OptionProduct[];
  selectedGroup: ProductGroup | null;
  onSelectGroup: (group: ProductGroup | null) => void;
  alert: FrameAlert | null;
  pending: boolean;
  onCancel: () => void;
};

type SharedFormProps = SharedFormBase & (
  | { mode: "create"; draft: CreateDraft }
  | { mode: "edit"; draft: EditDraft }
) & { onDraft: (next: CreateDraft | EditDraft) => void };

export function OrderFormBody({
  mode,
  role,
  draft,
  customers,
  products,
  selectedGroup,
  onSelectGroup,
  onDraft,
  alert,
  pending,
  onCancel,
}: SharedFormProps) {
  const brandListId = useId();
  const [uploadingDesign, setUploadingDesign] = useState(false);
  const [uploadDesignError, setUploadDesignError] = useState<string | null>(null);

  const handleDesignUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingDesign(true);
    setUploadDesignError(null);
    try {
      onDraft({ ...draft, designFileKey: await uploadDesignFile(file) });
    } catch {
      setUploadDesignError(labelFor("error", "photo_upload_failed"));
    } finally {
      setUploadingDesign(false);
    }
  };
  const [addProductId, setAddProductId] = useState("");
  const [addQty, setAddQty] = useState("");
  const [noPrintSelected, setNoPrintSelected] = useState(false);

  const byProductId = new Map(products.map((product) => [product.id, product]));
  const derived = draftLinesGroupAndPrint(draft.lines, byProductId);
  const activeGroup = derived.group ?? selectedGroup;
  const activePrint = derived.printType;
  const groupsLocked = draft.lines.length > 0;
  const editDraft = mode === "edit" ? draft : null;
  const isSaleEdit = editDraft?.state === "sale";
  const lockCustomer = editDraft?.lockCustomer ?? false;
  const needsReason = editDraft?.needsReason ?? false;
  const orderPaid = editDraft?.orderPaid ?? 0;

  const selectedCustomer = customers.find((customer) => customer.id === draft.customerId) ?? null;
  const customerBrands = selectedCustomer?.brands ?? [];

  const canEditPrices = !isSaleEdit && (role === "director" || role === "accountant");
  const canEditTool = canEditPrices;
  const isNoPrint = activePrint === "no_print" || (!groupsLocked && noPrintSelected);
  const isNewPrint = draft.orderType === "new_print";
  const hasPendingPlate = draft.lines.some(
    (line) => (byProductId.get(line.productId)?.pendingPlateFee ?? 0) > 0,
  );
  const showRotoTool = activePrint === "rotogravure" && isNewPrint;
  const showOffsetPlate =
    activePrint === "offset" && isNewPrint && (hasPendingPlate || Number(draft.plateFee) > 0);
  const toolAmount = draftToolAmount(draft, activePrint);
  const showBulkBrand = activeGroup !== null && !isCustomGroup(activeGroup);

  const pricedCatalog = products.filter((product) => product.sellingPrice !== null);
  const filteredCatalog = pricedCatalog.filter((product) => {
    if (activeGroup !== null && product.productGroup !== activeGroup) return false;
    if (activePrint !== null && product.printType !== activePrint) return false;
    if (activePrint === null && noPrintSelected && product.printType !== "no_print") return false;
    if (activePrint === null && !noPrintSelected && draft.orderType !== "" && product.printType === "no_print") {
      return false;
    }
    if (
      isCustomGroup(product.productGroup) &&
      draft.customerId !== "" &&
      product.customerId !== null &&
      product.customerId !== draft.customerId
    ) {
      return false;
    }
    return true;
  });

  const resolvedAddProduct =
    filteredCatalog.find((product) => product.id === addProductId) ?? filteredCatalog[0] ?? null;

  const postFields =
    mode === "edit"
      ? editFormFields(draft, activeGroup)
      : createFormFields(draft, activeGroup);

  function updateCustomer(customerId: string) {
    const cleanedLines = draft.lines.filter((line) => {
      const product = byProductId.get(line.productId);
      if (!product || !isCustomGroup(product.productGroup)) return true;
      return product.customerId === null || product.customerId === customerId;
    });
    onDraft({ ...draft, customerId, lines: cleanedLines });
  }

  function patchLine(index: number, patch: Partial<CreateLine>) {
    onDraft({
      ...draft,
      lines: draft.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)),
    });
  }

  function removeLine(index: number) {
    const nextLines = draft.lines.filter((_, at) => at !== index);
    if (nextLines.length === 0) {
      onDraft({
        ...draft,
        lines: [],
        orderType: "",
        designFileKey: "",
        cylinderQuantity: "0",
        cylinderUnitPrice: "0",
        plateFee: "0",
      });
      return;
    }
    onDraft({ ...draft, lines: nextLines });
  }

  function addLine() {
    if (!resolvedAddProduct) return;
    const price = resolvedAddProduct.sellingPrice ?? 0;
    const qty = addQty.trim() === "" ? (allowsDecimalQuantity(resolvedAddProduct.productGroup) ? "10" : "100") : addQty.trim();
    const isFirst = draft.lines.length === 0;
    const nextOrderType: OrderType | "" =
      resolvedAddProduct.printType === "no_print"
        ? ""
        : draft.orderType === ""
          ? "new_print"
          : draft.orderType;
    const nextPlateFee =
      resolvedAddProduct.printType === "offset" &&
      nextOrderType === "new_print" &&
      resolvedAddProduct.pendingPlateFee > 0 &&
      (draft.plateFee === "" || draft.plateFee === "0")
        ? String(resolvedAddProduct.pendingPlateFee)
        : draft.plateFee;
    const nextLine: EditLine = {
      key: `new-${Date.now()}-${Math.random()}`,
      productId: resolvedAddProduct.id,
      productName: resolvedAddProduct.name,
      quantity: qty,
      unitPrice: String(price),
      deliveryDate: "",
      locked: false,
    };
    if (isFirst) onSelectGroup(resolvedAddProduct.productGroup);
    onDraft({
      ...draft,
      orderType: nextOrderType,
      designFileKey: resolvedAddProduct.printType === "no_print" ? "" : draft.designFileKey,
      plateFee: nextPlateFee,
      lines: [...draft.lines, nextLine],
    });
    setAddQty("");
  }

  function switchOrderType(nextType: OrderType) {
    setNoPrintSelected(false);
    if (nextType !== "new_print") {
      onDraft({
        ...draft,
        orderType: nextType,
        cylinderQuantity: "0",
        cylinderUnitPrice: "0",
        plateFee: "0",
      });
      return;
    }
    const maxPendingPlate = draft.lines.reduce(
      (max, line) => Math.max(max, byProductId.get(line.productId)?.pendingPlateFee ?? 0),
      0,
    );
    const nextPlateFee =
      activePrint === "offset" && (draft.plateFee === "" || draft.plateFee === "0") && maxPendingPlate > 0
        ? String(maxPendingPlate)
        : draft.plateFee;
    onDraft({ ...draft, orderType: nextType, plateFee: nextPlateFee });
  }

  function selectNoPrint() {
    if (groupsLocked && activePrint !== "no_print") return;
    setNoPrintSelected(true);
    onDraft({
      ...draft,
      orderType: "",
      designFileKey: "",
      cylinderQuantity: "0",
      cylinderUnitPrice: "0",
      plateFee: "0",
    });
  }

  const previewLines = createPreview(
    draft.lines,
    activeGroup,
    toolAmount,
    activePrint,
    orderPaid,
    mode === "edit" ? (editDraft?.state ?? "draft") : "draft",
  );

  return (
    <Form method="post" className="order-create">
      <input type="hidden" name="intent" value={mode === "edit" ? "edit" : "create"} />
      {editDraft ? (
        <>
          <input type="hidden" name="id" value={editDraft.orderId} />
          <input type="hidden" name="orderId" value={editDraft.orderId} />
        </>
      ) : null}
      <input type="hidden" name="customerId" value={postFields.customerId} />
      <input type="hidden" name="brand" value={postFields.brand} />
      <input type="hidden" name="orderType" value={postFields.orderType} />
      <input type="hidden" name="designFileKey" value={postFields.designFileKey} />
      <input type="hidden" name="note" value={postFields.note} />
      <input type="hidden" name="lines" value={postFields.linesJson} />
      {(mode === "create" || canEditTool) ? (
        <>
          <input type="hidden" name="cylinderQuantity" value={postFields.cylinderQuantity} />
          <input type="hidden" name="cylinderUnitPrice" value={postFields.cylinderUnitPrice} />
          <input type="hidden" name="plateFee" value={postFields.plateFee} />
        </>
      ) : null}

      <div className="drawer-form__body">
        {alert ? (
          <div role="alert" className="sales-alert" data-testid="sales-form-alert">
            {alert.text}
          </div>
        ) : null}

        <div className="order-pair">
          {lockCustomer ? (
            <div className="sales-customer-locked" data-testid="sales-customer-locked">
              {selectedCustomer ? selectedCustomer.name : draft.customerId}
            </div>
          ) : (
            <select
              className="field__input"
              aria-label={labelFor("entity", "customer")}
              data-testid="sales-customer-select"
              value={draft.customerId}
              onChange={(event) => updateCustomer(event.target.value)}
            >
              <option value="">Chọn khách hàng…</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </select>
          )}

          {showBulkBrand ? (
            <div>
              <input
                type="text"
                className="field__input"
                aria-label={labelFor("entity", "brand")}
                data-testid="sales-brand-input"
                list={customerBrands.length > 0 ? brandListId : undefined}
                placeholder={`${labelFor("entity", "brand")}...`}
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
          ) : (
            <div />
          )}
        </div>

        <div className="order-choices order-choices--4" role="group" aria-label="Nhóm hàng">
          {PRODUCT_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              data-testid={`sales-group-${group}`}
              className={activeGroup === group ? "is-on" : ""}
              disabled={groupsLocked && activeGroup !== group}
              onClick={() => onSelectGroup(activeGroup === group ? null : group)}
            >
              {GROUP_LABEL[group]}
            </button>
          ))}
        </div>

        <div className="order-choices order-choices--4" role="group" aria-label="Kiểu đơn">
          {ORDER_TYPES.map((kind) => (
            <button
              key={kind}
              type="button"
              data-testid={`sales-type-${kind}`}
              className={!isNoPrint && draft.orderType === kind ? "is-on" : ""}
              disabled={
                (groupsLocked && activePrint === "no_print") ||
                (isSaleEdit && toolAmount > 0 && kind !== "new_print")
              }
              onClick={() => switchOrderType(kind)}
            >
              {ORDER_TYPE_LABEL[kind]}
            </button>
          ))}
          <button
            type="button"
            data-testid="sales-type-no_print"
            className={isNoPrint ? "is-on" : ""}
            disabled={groupsLocked && activePrint !== "no_print"}
            onClick={selectNoPrint}
          >
            {labelFor("print_type", "no_print")}
          </button>
        </div>

        <div className="order-sheet">
          <div className="order-add">
            <select
              className="field__input"
              aria-label="Chọn sản phẩm có giá"
              data-testid="sales-product-picker"
              value={resolvedAddProduct?.id ?? ""}
              onChange={(event) => setAddProductId(event.target.value)}
            >
              {filteredCatalog.length === 0 ? (
                <option value="">Không có sản phẩm đã có giá phù hợp</option>
              ) : (
                filteredCatalog.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({PRINT_TYPE_LABEL[product.printType]} · {formatAmount(product.sellingPrice ?? 0)})
                  </option>
                ))
              )}
            </select>
            <div className="unit-box unit-box--add">
              <input
                type="text"
                inputMode={
                  allowsDecimalQuantity(resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs")
                    ? "decimal"
                    : "numeric"
                }
                className="unit-box__input num"
                aria-label="Số lượng thêm"
                data-testid="sales-add-qty"
                placeholder={allowsDecimalQuantity(resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs") ? "10,5" : "1.000"}
                value={formatFormattedNumber(
                  addQty,
                  allowsDecimalQuantity(resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs"),
                )}
                onChange={(event) =>
                  setAddQty(
                    parseFormattedNumber(
                      event.target.value,
                      allowsDecimalQuantity(resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs"),
                    ),
                  )
                }
              />
              <span className="unit-box__suffix">
                {GROUP_UNIT[resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs"]}
              </span>
            </div>
            <button
              type="button"
              data-testid="sales-add-line"
              className="button button--ghost quote-add-line-btn"
              onClick={addLine}
              disabled={!resolvedAddProduct}
            >
              + Thêm dòng
            </button>
          </div>

          {draft.lines.length > 0 || toolAmount > 0 ? (
            <div className="order-line-head">
              <span>{labelFor("field", "product_name")}</span>
              <span className="num">{labelFor("field", "quantity")}</span>
              <span className="num">{labelFor("field", "unit_price")}</span>
            </div>
          ) : null}

          {draft.lines.map((line, index) => {
            const product = byProductId.get(line.productId);
            const group = product?.productGroup ?? activeGroup ?? "tui_ngcs";
            const allowDec = allowsDecimalQuantity(group);
            const unit = product ? GROUP_UNIT[product.productGroup] : "";
            const lineLocked = mode === "edit" && "locked" in line && line.locked;
            const unitPriceEditable =
              !isSaleEdit &&
              (canEditPrices || (role === "sales" && product?.productGroup === "tui_ngcs"));
            return (
              <div className="order-line-edit" key={line.key} data-testid={`sales-line-row-${index}`}>
                <div className="order-line-title">
                  {lineLocked ? null : (
                    <button
                      type="button"
                      className="order-line-remove"
                      aria-label="Xóa dòng"
                      onClick={() => removeLine(index)}
                    >
                      ×
                    </button>
                  )}
                  <div className="order-line-title__text">
                    <span className="order-edit-name">
                      {product?.name ?? ("productName" in line ? line.productName : undefined) ?? line.productId}
                    </span>
                    {draft.lines.length > 1 && isCustomGroup(activeGroup) && !isNoPrint ? (
                      <input
                        type="text"
                        className="field__input"
                        aria-label={`Tệp mẫu dòng ${index + 1}`}
                        data-testid={`sales-line-design-${index}`}
                        placeholder="File mẫu dòng (nếu khác)"
                        value={line.designFileKey ?? ""}
                        readOnly={lineLocked}
                        onChange={(event) => patchLine(index, { designFileKey: event.target.value })}
                      />
                    ) : null}
                  </div>
                </div>
                <div className={`order-line-qty unit-box${lineLocked ? " is-readonly" : ""}`}>
                  <input
                    type="text"
                    inputMode={allowDec ? "decimal" : "numeric"}
                    aria-label={labelFor("field", "quantity")}
                    data-testid={`sales-line-qty-${index}`}
                    className="unit-box__input num"
                    value={formatFormattedNumber(line.quantity, allowDec)}
                    onChange={(event) =>
                      patchLine(index, { quantity: parseFormattedNumber(event.target.value, allowDec) })
                    }
                    readOnly={lineLocked}
                  />
                  <span className="unit-box__suffix">{unit}</span>
                </div>
                <div
                  className={`order-line-price-wrap unit-box${lineLocked || !unitPriceEditable ? " is-readonly" : ""}`}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={labelFor("field", "unit_price")}
                    data-testid={`sales-line-price-${index}`}
                    className="unit-box__input num"
                    value={formatFormattedNumber(line.unitPrice, false)}
                    onChange={(event) =>
                      patchLine(index, { unitPrice: parseFormattedNumber(event.target.value, false) })
                    }
                    readOnly={lineLocked || !unitPriceEditable}
                  />
                  <span className="unit-box__suffix">đ</span>
                </div>
              </div>
            );
          })}

          {toolAmount > 0 ? (
            <div className="order-line-edit order-line-edit--tool" data-testid="sales-tool-preview-row">
              <span>{activePrint === "offset" ? labelFor("work_tool", "plate") : `Trục in (${draft.cylinderQuantity} trục)`}</span>
              <span className="num sales-hint">—</span>
              <span className="num">{formatAmount(toolAmount)}</span>
            </div>
          ) : null}
        </div>

        {showRotoTool ? (
          <div className="order-pair" data-testid="sales-roto-tool-inputs">
            <input
              type="text"
              inputMode="numeric"
              className="field__input num"
              aria-label="Số trục"
              data-testid="sales-cyl-qty"
              placeholder="Số trục..."
              value={formatFormattedNumber(draft.cylinderQuantity, false)}
              readOnly={!canEditTool}
              onChange={(event) =>
                onDraft({ ...draft, cylinderQuantity: parseFormattedNumber(event.target.value, false) })
              }
            />
            <input
              type="text"
              inputMode="numeric"
              className="field__input num"
              aria-label={labelFor("field", "print_tool_price")}
              data-testid="sales-cyl-price"
              placeholder="Đơn giá trục (đ)..."
              value={formatFormattedNumber(draft.cylinderUnitPrice, false)}
              readOnly={!canEditTool}
              onChange={(event) =>
                onDraft({ ...draft, cylinderUnitPrice: parseFormattedNumber(event.target.value, false) })
              }
            />
          </div>
        ) : null}

        {showOffsetPlate ? (
          <div className="order-pair" data-testid="sales-offset-plate-inputs">
            <input
              type="text"
              inputMode="numeric"
              className="field__input num"
              aria-label={labelFor("field", "plate_fee")}
              data-testid="sales-plate-fee"
              placeholder="Phí khuôn in (đ)..."
              value={formatFormattedNumber(draft.plateFee, false)}
              readOnly={!canEditTool}
              onChange={(event) =>
                onDraft({ ...draft, plateFee: parseFormattedNumber(event.target.value, false) })
              }
            />
            <div />
          </div>
        ) : null}

        <div className="order-pay-sheet">
          {!isNoPrint ? (
            <div className="order-design-box">
              <div className="order-thumb" aria-label="Tệp thiết kế">
                {draft.designFileKey ? (
                  <span>{draft.designFileKey}</span>
                ) : (
                  <span className="sales-hint">
                    {draft.orderType === "reprint"
                      ? "Tái bản: tự lấy tệp đơn trước"
                      : labelFor("field", "design_file_empty")}
                  </span>
                )}
              </div>
              <input
                type="text"
                className="field__input"
                aria-label="Tệp thiết kế"
                data-testid="sales-design-input"
                placeholder="Khóa tệp thiết kế (vd: mau-a.png)"
                value={draft.designFileKey}
                onChange={(event) => onDraft({ ...draft, designFileKey: event.target.value })}
              />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                aria-label="Tải file thiết kế"
                data-testid="sales-design-upload"
                disabled={uploadingDesign || pending}
                onChange={(event) => {
                  void handleDesignUpload(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              {uploadDesignError === null ? null : (
                <span className="strip strip--danger" role="alert">
                  {uploadDesignError}
                </span>
              )}
              {isStoredDesignFile(draft.designFileKey) ? (
                isDesignPdf(draft.designFileKey) ? (
                  <a
                    className="sales-inline-link"
                    href={designFileUrl(draft.designFileKey)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Mở file
                  </a>
                ) : (
                  <img
                    src={designFileUrl(draft.designFileKey)}
                    alt="Ảnh thiết kế"
                    className="quote-media-preview-img"
                  />
                )
              ) : null}
            </div>
          ) : (
            <div />
          )}

          <div className="order-pay">
            {previewLines.map((line) => (
              <Fragment key={line.label}>
                <span className={line.strong ? "order-pay__label order-pay__total" : "order-pay__label"}>
                  {line.label}
                </span>
                <span className={line.strong ? "num order-pay__total" : "num"}>{line.value}</span>
                {line.underline ? <div className="order-pay__rule" /> : null}
              </Fragment>
            ))}
          </div>
        </div>

        <input
          type="text"
          className="field__input"
          aria-label="Ghi chú"
          data-testid="sales-note-input"
          placeholder="Ghi chú đơn hàng (không bắt buộc)..."
          value={draft.note}
          onChange={(event) => onDraft({ ...draft, note: event.target.value })}
        />

        {needsReason ? (
          <input
            type="text"
            name="reason"
            aria-label="Lý do sửa"
            data-testid="sales-edit-reason"
            placeholder="Nhập lý do sửa đơn đã chốt (bắt buộc)..."
            className="field__input order-reason"
            value={editDraft?.reason ?? ""}
            onChange={(event) =>
              editDraft && onDraft({ ...editDraft, reason: event.target.value })
            }
          />
        ) : null}
      </div>

      <div className="drawer-footer">
        <button
          type="button"
          data-testid={mode === "edit" ? "sales-edit-cancel" : "sales-create-cancel"}
          className="button button--ghost"
          onClick={onCancel}
          disabled={pending}
        >
          {labelFor("action", "cancel")}
        </button>
        <button
          type="submit"
          data-testid={mode === "edit" ? "sales-edit-save" : "sales-create-save"}
          className="button button--primary"
          disabled={pending || draft.lines.length === 0 || draft.customerId === ""}
        >
          {mode === "edit" ? labelFor("action", "save") : "Lưu đơn nháp"}
        </button>
      </div>
    </Form>
  );
}

export function OrderEdit({
  role,
  draft,
  customers,
  products,
  alert,
  pending,
  onDraft,
  onCancel,
}: {
  role: Role;
  draft: EditDraft;
  customers: OptionCustomer[];
  products: OptionProduct[];
  alert: FrameAlert | null;
  pending: boolean;
  onDraft: (draft: EditDraft) => void;
  onCancel: () => void;
}) {
  const [fallbackGroup, setFallbackGroup] = useState<ProductGroup | null>(null);
  return (
    <OrderFormBody
      mode="edit"
      role={role}
      draft={draft}
      customers={customers}
      products={products}
      selectedGroup={fallbackGroup}
      onSelectGroup={setFallbackGroup}
      onDraft={(next) => {
        if ("orderId" in next) onDraft(next);
      }}
      alert={alert}
      pending={pending}
      onCancel={onCancel}
    />
  );
}
