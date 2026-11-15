import { Fragment, useId, useState } from "react";
import { Form, Link } from "react-router";

import type { Role } from "../../access/public.ts";
import { labelFor } from "../../../labels/index.ts";
import {
  CUSTOM_OWNED_GROUPS,
  ORDER_TYPES,
  PRODUCT_GROUPS,
  allowsDecimalQuantity,
  type OrderType,
  type ProductGroup,
} from "../model/order.ts";
import {
  createFormFields,
  createLineAmount,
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
import type { OptionCustomer, OptionProduct } from "./sales-decode.ts";

function isCustomGroup(group: ProductGroup | null): boolean {
  return group !== null && (CUSTOM_OWNED_GROUPS as readonly string[]).includes(group);
}

function formatLineStep(group: ProductGroup | null): string {
  return group !== null && allowsDecimalQuantity(group) ? "any" : "1";
}

function moneyValue(line: { label: string; value: string; strong: boolean }) {
  return <span className={line.strong ? "num order-pay__total" : "num"}>{line.value}</span>;
}

type SharedFormProps = {
  mode: "create" | "edit";
  role: Role;
  draft: CreateDraft | EditDraft;
  customers: OptionCustomer[];
  products: OptionProduct[];
  selectedGroup: ProductGroup | null;
  onSelectGroup: (group: ProductGroup | null) => void;
  onDraft: (next: CreateDraft | EditDraft) => void;
  alert: FrameAlert | null;
  pending: boolean;
  onCancel: () => void;
  onSubmitClick?: () => void;
};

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
  onSubmitClick,
}: SharedFormProps) {
  const brandListId = useId();
  const [addProductId, setAddProductId] = useState("");
  const [addQty, setAddQty] = useState("");

  const byProductId = new Map(products.map((product) => [product.id, product]));
  const derived = draftLinesGroupAndPrint(draft.lines, byProductId);
  const activeGroup = derived.group ?? selectedGroup;
  const activePrint = derived.printType;
  const groupsLocked = draft.lines.length > 0;
  const editDraft = mode === "edit" ? (draft as EditDraft) : null;
  const lockCustomer = editDraft?.lockCustomer ?? false;
  const needsReason = editDraft?.needsReason ?? false;
  const orderPaid = editDraft?.orderPaid ?? 0;

  const selectedCustomer = customers.find((customer) => customer.id === draft.customerId) ?? null;
  const customerBrands = selectedCustomer?.brands ?? [];

  const canEditPrices = role === "director" || role === "accountant";
  const canEditTool = canEditPrices;
  const isNoPrint = activePrint === "no_print";
  const showOrderType = activePrint !== null && !isNoPrint;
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
      ? editFormFields(draft as EditDraft, activeGroup)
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

  const previewLines = createPreview(
    draft.lines,
    activeGroup,
    toolAmount,
    activePrint,
    orderPaid,
    mode === "edit" ? (editDraft?.state ?? "draft") : "draft",
  );

  return (
    <Form method="post" className="order-create" onSubmit={onSubmitClick}>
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
          <div className="field">
            <span className="field__label">{labelFor("entity", "customer")}</span>
            {lockCustomer ? (
              <div className="sales-readonly-box" data-testid="sales-customer-locked">
                {selectedCustomer
                  ? `${selectedCustomer.code} — ${selectedCustomer.name}`
                  : draft.customerId}
                <span className="sales-hint">
                  {orderPaid > 0 ? " (đã thu tiền)" : " (đơn đã chốt)"}
                </span>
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
                    {customer.code} — {customer.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {showBulkBrand ? (
            <div className="field">
              <span className="field__label">{labelFor("entity", "brand")}</span>
              <input
                type="text"
                className="field__input"
                aria-label={labelFor("entity", "brand")}
                data-testid="sales-brand-input"
                list={customerBrands.length > 0 ? brandListId : undefined}
                placeholder="Nhập thương hiệu"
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

        <div className="field">
          <span className="field__label">
            Nhóm hàng
            {groupsLocked ? (
              <span className="sales-hint"> · Đã khóa theo dòng 1 ({PRINT_TYPE_LABEL[activePrint!]})</span>
            ) : null}
          </span>
          <div className="order-choices" role="group" aria-label="Nhóm hàng">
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
        </div>

        {showOrderType ? (
          <div className="field">
            <span className="field__label">Kiểu đơn</span>
            <div className="order-choices" role="group" aria-label="Kiểu đơn">
              {ORDER_TYPES.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  data-testid={`sales-type-${kind}`}
                  className={draft.orderType === kind ? "is-on" : ""}
                  onClick={() => switchOrderType(kind)}
                >
                  {ORDER_TYPE_LABEL[kind]}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="order-sheet">
          <div className="order-line-head">
            <span>{labelFor("field", "product_name")}</span>
            <span>{labelFor("field", "quantity")}</span>
            <span className="num">Đơn giá</span>
            <span className="num">{labelFor("money", "line_amount")}</span>
          </div>

          {draft.lines.map((line, index) => {
            const product = byProductId.get(line.productId);
            const unit = product ? GROUP_UNIT[product.productGroup] : "";
            const lineLocked = mode === "edit" && (line as EditLine).locked;
            const unitPriceEditable =
              canEditPrices || (role === "sales" && product?.productGroup === "tui_ngcs");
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
                  <div>
                    <span className="order-edit-name">
                      {product?.name ?? (line as EditLine).productName ?? line.productId}
                    </span>
                    {role === "sales" && product?.productGroup === "tui_ngcs" && product.sellingPrice ? (
                      <span className="sales-hint">
                        Tối thiểu {formatAmount(product.sellingPrice)}
                      </span>
                    ) : null}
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
                <div className="order-line-qty">
                  <input
                    type="number"
                    min={allowsDecimalQuantity(product?.productGroup ?? "tui_ngcs") ? "0.000001" : "1"}
                    step={formatLineStep(product?.productGroup ?? null)}
                    aria-label={labelFor("field", "quantity")}
                    data-testid={`sales-line-qty-${index}`}
                    className="field__input num"
                    value={line.quantity}
                    onChange={(event) => patchLine(index, { quantity: event.target.value })}
                    readOnly={lineLocked}
                  />
                  <span>{unit}</span>
                </div>
                <input
                  type="number"
                  min={1}
                  step={1}
                  aria-label="Đơn giá"
                  data-testid={`sales-line-price-${index}`}
                  className="field__input num"
                  value={line.unitPrice}
                  onChange={(event) => patchLine(index, { unitPrice: event.target.value })}
                  readOnly={lineLocked || !unitPriceEditable}
                />
                <span className="num">{createLineAmount(line, activeGroup)}</span>
              </div>
            );
          })}

          {toolAmount > 0 ? (
            <div className="order-line-edit order-line-edit--tool" data-testid="sales-tool-preview-row">
              <span>{activePrint === "offset" ? labelFor("work_tool", "plate") : `Trục in (${draft.cylinderQuantity} trục)`}</span>
              <span className="sales-hint">—</span>
              <span className="num">—</span>
              <span className="num">{formatAmount(toolAmount)}</span>
            </div>
          ) : null}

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
                    {product.code} — {product.name} ({PRINT_TYPE_LABEL[product.printType]} · {formatAmount(product.sellingPrice ?? 0)})
                  </option>
                ))
              )}
            </select>
            <input
              type="number"
              min={
                allowsDecimalQuantity(resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs")
                  ? "0.000001"
                  : "1"
              }
              step={formatLineStep(resolvedAddProduct?.productGroup ?? activeGroup)}
              className="field__input num"
              aria-label="Số lượng thêm"
              data-testid="sales-add-qty"
              placeholder={allowsDecimalQuantity(resolvedAddProduct?.productGroup ?? activeGroup ?? "tui_ngcs") ? "10.5" : "500"}
              value={addQty}
              onChange={(event) => setAddQty(event.target.value)}
            />
            <button
              type="button"
              data-testid="sales-add-line"
              className="button"
              onClick={addLine}
              disabled={!resolvedAddProduct}
            >
              Thêm
            </button>
          </div>
          <p className="sales-hint">
            Sản phẩm chưa có giá hoặc quy cách mới:{" "}
            <Link to="/quotations" className="sales-inline-link">
              Tạo phiếu Xin giá →
            </Link>
          </p>
        </div>

        {showRotoTool ? (
          <div className="order-pair" data-testid="sales-roto-tool-inputs">
            <label className="field">
              <span className="field__label">Số trục</span>
              <input
                type="number"
                min={0}
                step={1}
                className="field__input num"
                aria-label="Số trục"
                data-testid="sales-cyl-qty"
                value={draft.cylinderQuantity}
                readOnly={!canEditTool}
                onChange={(event) => onDraft({ ...draft, cylinderQuantity: event.target.value })}
              />
            </label>
            <label className="field">
              <span className="field__label">Đơn giá trục (đ)</span>
              <input
                type="number"
                min={0}
                step={1}
                className="field__input num"
                aria-label={labelFor("field", "print_tool_price")}
                data-testid="sales-cyl-price"
                value={draft.cylinderUnitPrice}
                readOnly={!canEditTool}
                onChange={(event) => onDraft({ ...draft, cylinderUnitPrice: event.target.value })}
              />
            </label>
          </div>
        ) : null}

        {showOffsetPlate ? (
          <div className="order-pair" data-testid="sales-offset-plate-inputs">
            <label className="field">
              <span className="field__label">Phí khuôn in (đ)</span>
              <input
                type="number"
                min={0}
                step={1}
                className="field__input num"
                aria-label={labelFor("field", "plate_fee")}
                data-testid="sales-plate-fee"
                value={draft.plateFee}
                readOnly={!canEditTool}
                onChange={(event) => onDraft({ ...draft, plateFee: event.target.value })}
              />
            </label>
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
            </div>
          ) : (
            <div />
          )}

          <div className="order-pay">
            {previewLines.map((line) => (
              <Fragment key={line.label}>
                <span className="order-pay__label">{line.label}</span>
                {moneyValue(line)}
                {line.underline ? <div className="order-pay__rule" /> : null}
              </Fragment>
            ))}
          </div>
        </div>

        <label className="field">
          <span className="field__label">Ghi chú</span>
          <input
            type="text"
            className="field__input"
            aria-label="Ghi chú"
            data-testid="sales-note-input"
            placeholder="Ghi chú đơn hàng (không bắt buộc)"
            value={draft.note}
            onChange={(event) => onDraft({ ...draft, note: event.target.value })}
          />
        </label>

        {needsReason ? (
          <label className="field">
            <span className="field__label">Lý do sửa (bắt buộc cho đơn đã chốt)</span>
            <input
              type="text"
              name="reason"
              aria-label="Lý do sửa"
              data-testid="sales-edit-reason"
              placeholder="Nhập lý do sửa đơn đã chốt"
              className="field__input order-reason"
              value={editDraft?.reason ?? ""}
              onChange={(event) =>
                editDraft && onDraft({ ...editDraft, reason: event.target.value })
              }
            />
          </label>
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
  onSubmit,
  onCancel,
}: {
  role: Role;
  draft: EditDraft;
  customers: OptionCustomer[];
  products: OptionProduct[];
  alert: FrameAlert | null;
  pending: boolean;
  onDraft: (draft: EditDraft) => void;
  onSubmit: () => void;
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
      onDraft={(next) => onDraft(next as EditDraft)}
      alert={alert}
      pending={pending}
      onCancel={onCancel}
      onSubmitClick={onSubmit}
    />
  );
}
