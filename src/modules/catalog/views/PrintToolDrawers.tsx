import { Form } from "react-router";

import type { PartnerRow } from "../model/partner.ts";
import { PRINT_TOOL_LOCATIONS, type PrintToolRow } from "../model/print-tool.ts";
import { LABEL, PRINT_TOOL_LOCATION_LABEL, TERM } from "./labels.ts";

export function printToolCustomers(
  partners: PartnerRow[],
  currentId: string | null,
): PartnerRow[] {
  return partners.filter((partner) => partner.customer !== null || partner.id === currentId);
}

export function PrintToolViewDrawer({
  tool,
  partners,
  canEdit,
  onClose,
  onEdit,
}: {
  tool: PrintToolRow;
  partners: PartnerRow[];
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const customer = partners.find((p) => p.id === tool.partnerId);
  const totalAmount = tool.quantity * tool.unitPrice;

  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="property-list">
          <div className="property-item">
            <dt>Mã trục</dt>
            <dd>
              <code className="code">{tool.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>Khách hàng</dt>
            <dd className="property-item__name">
              {customer ? customer.name : tool.partnerId}
            </dd>
          </div>
          <div className="property-item">
            <dt>{TERM.print_tool_quantity}</dt>
            <dd>{tool.quantity}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.print_tool_unit_price}</dt>
            <dd>{tool.unitPrice.toLocaleString("vi-VN")} đ</dd>
          </div>
          <div className="property-item">
            <dt>Thành tiền</dt>
            <dd>{totalAmount.toLocaleString("vi-VN")} đ</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.print_tool_location}</dt>
            <dd>{PRINT_TOOL_LOCATION_LABEL[tool.location]}</dd>
          </div>
          <div className="property-item">
            <dt>Thanh toán</dt>
            <dd>
              <span className={`status-badge status-badge--${tool.paid ? "active" : "inactive"}`}>
                {tool.paid ? TERM.print_tool_paid : TERM.print_tool_unpaid}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <div className="drawer-footer drawer-footer--right">
        {canEdit ? (
          <button
            type="button"
            className="button button--primary"
            onClick={onEdit}
            data-testid="edit-print-tool"
          >
            Sửa
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function PrintToolForm({
  scope,
  intent,
  tool,
  customers,
  onCancel,
}: {
  scope: string;
  intent: "create_print_tool" | "update_print_tool";
  tool: PrintToolRow | null;
  customers: PartnerRow[];
  onCancel?: () => void;
}) {
  const creating = tool === null;

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {tool === null ? null : <input type="hidden" name="id" value={tool.id} />}
      <div className="drawer-form__body">
        <div className="guideline-input">
          <label htmlFor={`${scope}-customer`} className="guideline-input__label">
            {LABEL.customer}
          </label>
          <select
            className="field__input"
            id={`${scope}-customer`}
            name="partnerId"
            defaultValue={tool?.partnerId ?? ""}
            required
            aria-label={LABEL.customer}
            data-testid={`${scope}-customer`}
          >
            <option value="">— Chọn khách hàng —</option>
            {customers.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.name}
              </option>
            ))}
          </select>
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-quantity`} className="guideline-input__label">
            {TERM.print_tool_quantity}
          </label>
          <input
            className="guideline-input__field"
            type="number"
            id={`${scope}-quantity`}
            name="quantity"
            min={1}
            step={1}
            required
            defaultValue={tool?.quantity ?? ""}
            aria-label={TERM.print_tool_quantity}
            data-testid={`${scope}-quantity`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-unit-price`} className="guideline-input__label">
            {TERM.print_tool_unit_price} (VNĐ)
          </label>
          <input
            className="guideline-input__field"
            type="number"
            id={`${scope}-unit-price`}
            name="unitPrice"
            min={1}
            step={1}
            required
            defaultValue={tool?.unitPrice ?? ""}
            aria-label={TERM.print_tool_unit_price}
            data-testid={`${scope}-unit-price`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-location`} className="guideline-input__label">
            {TERM.print_tool_location}
          </label>
          <select
            className="field__input"
            id={`${scope}-location`}
            name="location"
            defaultValue={tool?.location ?? ""}
            required
            aria-label={TERM.print_tool_location}
            data-testid={`${scope}-location`}
          >
            <option value="">— Chọn vị trí —</option>
            {PRINT_TOOL_LOCATIONS.map((code) => (
              <option key={code} value={code}>
                {PRINT_TOOL_LOCATION_LABEL[code]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="drawer-footer">
        {onCancel ? (
          <button type="button" className="button button--ghost" onClick={onCancel}>
            Hủy
          </button>
        ) : null}
        <button
          className="button button--primary"
          type="submit"
          aria-label={creating ? TERM.create_print_tool : TERM.save}
          title={creating ? TERM.create_print_tool : TERM.save}
          data-testid={creating ? "create-print-tool-submit" : "save-print-tool"}
        >
          {creating ? TERM.create_print_tool : TERM.save}
        </button>
      </div>
    </Form>
  );
}
