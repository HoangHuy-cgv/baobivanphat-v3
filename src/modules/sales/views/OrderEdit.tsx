import { Fragment, type ReactNode } from "react";
import { Form, useNavigation } from "react-router";

import type { ProductGroup } from "../model/order.ts";
import {
  createLineAmount,
  createPreview,
  editFormFields,
  type EditDraft,
  type EditLine,
} from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT } from "./labels.ts";
import type { OptionCustomer, OptionProduct } from "./sales-decode.ts";

const GROUPS: readonly ProductGroup[] = [
  "tui_ngcs",
  "single_film_pouch",
  "laminated_pouch",
  "laminated_roll",
];

function moneyValue(line: { value: string; strong: boolean; testId?: string }): ReactNode {
  return line.strong ? (
    <strong className="num" data-testid={line.testId}>
      {line.value}
    </strong>
  ) : (
    <span className="num" data-testid={line.testId}>
      {line.value}
    </span>
  );
}

export function OrderEdit({
  orderId,
  draft,
  customers,
  products,
  alert,
  onDraft,
  onCancel,
}: {
  orderId: string;
  draft: EditDraft;
  customers: readonly OptionCustomer[];
  products: readonly OptionProduct[];
  alert: ReactNode;
  onDraft: (draft: EditDraft) => void;
  onCancel: () => void;
}) {
  const pending = useNavigation().state !== "idle";
  const fields = editFormFields(draft);
  const shown = draft.group === null ? products : products.filter((product) => product.productGroup === draft.group);

  function patchLine(index: number, patch: Partial<EditLine>) {
    onDraft({
      ...draft,
      lines: draft.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)),
    });
  }

  function addLine() {
    const product = products.find((item) => item.id === draft.pickerProductId);
    if (product === undefined) return;
    onDraft({
      ...draft,
      pickerProductId: "",
      lines: [
        ...draft.lines,
        {
          id: null,
          productId: product.id,
          name: product.name,
          productGroup: product.productGroup,
          quantity: "",
          unitPrice: "",
          route: null,
          deliveryDate: null,
        },
      ],
    });
  }

  function removeLine(index: number) {
    onDraft({ ...draft, lines: draft.lines.filter((_, at) => at !== index) });
  }

  return (
    <Form method="post" data-testid="sales-edit-form" className="order-create">
      <div className="drawer-form__body">
        {alert}
        <input type="hidden" name="id" value={orderId} />
        <input type="hidden" name="intent" value="edit" />
        <input type="hidden" name="customerId" value={fields.customerId} />
        <input type="hidden" name="lines" value={fields.lines} />
        {draft.needsReason ? null : <input type="hidden" name="reason" value="" />}
        <div className="order-pair">
          <select
            aria-label="Khách hàng"
            className="field__input"
            value={draft.customerId}
            disabled={draft.lockCustomer}
            onChange={(event) => onDraft({ ...draft, customerId: event.target.value })}
          >
            <option value="">Khách hàng</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
          <input
            name="brand"
            aria-label="Thương hiệu"
            placeholder="Thương hiệu"
            className="field__input"
            value={draft.brand}
            onChange={(event) => onDraft({ ...draft, brand: event.target.value })}
          />
        </div>
        <div className="order-choices" aria-label="Nhóm sản phẩm">
          {GROUPS.map((value) => (
            <button
              key={value}
              type="button"
              className={draft.group === value ? "is-on" : ""}
              aria-pressed={draft.group === value}
              onClick={() => onDraft({ ...draft, group: draft.group === value ? null : value })}
            >
              {GROUP_LABEL[value]}
            </button>
          ))}
        </div>
        <div className="order-add">
          <select
            aria-label="Sản phẩm"
            className="field__input"
            value={draft.pickerProductId}
            onChange={(event) => onDraft({ ...draft, pickerProductId: event.target.value })}
          >
            <option value="">Chọn sản phẩm từ catalog</option>
            {shown.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="button button--ghost"
            disabled={draft.pickerProductId === ""}
            onClick={addLine}
          >
            Thêm
          </button>
        </div>
        <div className="order-sheet">
          {draft.lines.length > 0 && (
            <div className="order-line-edit order-line-head">
              <span>Tên hàng</span>
              <span>Số lượng</span>
              <span>Đơn giá</span>
              <span>Thành tiền</span>
            </div>
          )}
          {draft.lines.map((line, index) => (
            <div key={`${line.id ?? "new"}-${index}`} className="order-line-edit">
              <span className="order-edit-name">
                <span>{line.name}</span>
                <button type="button" className="order-line-remove" onClick={() => removeLine(index)}>
                  Bỏ
                </button>
              </span>
              <span className="order-line-qty">
                <input
                  value={line.quantity}
                  onChange={(event) => patchLine(index, { quantity: event.target.value })}
                  inputMode="numeric"
                  placeholder="Số lượng"
                  aria-label="Số lượng"
                  className="field__input"
                />
                <span>{GROUP_UNIT[line.productGroup]}</span>
              </span>
              <input
                value={line.unitPrice}
                onChange={(event) => patchLine(index, { unitPrice: event.target.value })}
                inputMode="numeric"
                placeholder="Đơn giá"
                aria-label="Đơn giá"
                className="field__input"
              />
              <span className="num">{createLineAmount(line)}</span>
            </div>
          ))}
          <div className="order-pay-sheet">
            <div className="order-thumb">{draft.designFileKey ?? "Ảnh thiết kế"}</div>
            {createPreview(draft.lines).map((line) => (
              <Fragment key={line.label}>
                <span className="num">{line.label}</span>
                {moneyValue(line)}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
      {draft.needsReason ? (
        <input
          name="reason"
          aria-label="Lý do sửa"
          placeholder="Lý do sửa"
          className="field__input order-reason"
          value={draft.reason}
          onChange={(event) => onDraft({ ...draft, reason: event.target.value })}
        />
      ) : null}
      <div className="drawer-footer">
        <button type="button" data-testid="sales-edit-cancel" className="button button--ghost" onClick={onCancel} disabled={pending}>
          Hủy
        </button>
        <button type="submit" data-testid="sales-edit-save" className="button button--primary" disabled={pending}>
          Lưu
        </button>
      </div>
    </Form>
  );
}
