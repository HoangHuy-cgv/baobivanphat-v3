import { Form } from "react-router";

import type { PartnerRow } from "../../model/partner.ts";
import {
  PRINT_TOOL_LOCATIONS,
  PRINT_TOOL_PRODUCT_LIMIT,
  type PrintToolRow,
} from "../../model/print-tool.ts";
import { labelFor } from "../../../../labels/index.ts";
import { LABEL, PRINT_TOOL_LOCATION_LABEL, TERM } from "../labels.ts";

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
  onEdit,
}: {
  tool: PrintToolRow;
  partners: PartnerRow[];
  canEdit: boolean;
  onEdit: () => void;
}) {
  const customer = partners.find((partner) => partner.id === tool.partnerId);

  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="property-list">
          <div className="property-item">
            <dt>{TERM.print_tool_code}</dt>
            <dd>
              <code className="code">{tool.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>{TERM.product_name}</dt>
            <dd>{tool.product}</dd>
          </div>
          <div className="property-item">
            <dt>{LABEL.customer}</dt>
            <dd className="property-item__name">{customer ? customer.name : ""}</dd>
          </div>
          <div className="property-item">
            <dt>{TERM.print_tool_location}</dt>
            <dd>{PRINT_TOOL_LOCATION_LABEL[tool.location]}</dd>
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
  const customerRequired = tool === null || tool.partnerId !== null;

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {tool === null ? null : <input type="hidden" name="id" value={tool.id} />}
      <div className="drawer-form__body">
        <div className="guideline-input">
          <label htmlFor={`${scope}-code`} className="guideline-input__label">
            {TERM.print_tool_code}
          </label>
          <input
            className="guideline-input__field"
            type="text"
            id={`${scope}-code`}
            name="code"
            required
            pattern="[A-Za-z0-9_\-]{1,32}"
            maxLength={32}
            defaultValue={tool?.code ?? ""}
            placeholder="VD: G4010806, G401-0806"
            aria-label={TERM.print_tool_code}
            data-testid={`${scope}-code`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-product`} className="guideline-input__label">
            {TERM.product_name}
          </label>
          <input
            className="guideline-input__field"
            type="text"
            id={`${scope}-product`}
            name="product"
            required
            maxLength={PRINT_TOOL_PRODUCT_LIMIT}
            defaultValue={tool?.product ?? ""}
            aria-label={TERM.product_name}
            data-testid={`${scope}-product`}
          />
        </div>

        <div className="guideline-input">
          <label htmlFor={`${scope}-customer`} className="guideline-input__label">
            {LABEL.customer}
          </label>
          <select
            className="field__input"
            id={`${scope}-customer`}
            name="partnerId"
            defaultValue={tool?.partnerId ?? ""}
            required={customerRequired}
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
            {labelFor("action", "cancel")}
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
