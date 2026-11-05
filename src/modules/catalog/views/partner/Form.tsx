import { useState } from "react";
import { Form } from "react-router";

import {
  PAYMENT_MODES,
  rolesOf,
  type PartnerRole,
  type PartnerRow,
  type PaymentMode,
  type SupplierKind,
} from "../../model/partner.ts";
import { PAYMENT_LABEL, SUPPLIER_KIND_LABEL, TERM } from "../labels.ts";

function PartnerIdentityFields({ scope, partner }: { scope: string; partner: PartnerRow | null }) {
  return (
    <>
      <div className="guideline-input">
        <label htmlFor={`${scope}-name`} className="guideline-input__label">
          Tên đối tác (ngắn gọn)
        </label>
        <input
          className="guideline-input__field"
          id={`${scope}-name`}
          name="name"
          defaultValue={partner?.name ?? ""}
          placeholder="Nhập tên đối tác thường gọi..."
          required
          maxLength={200}
          data-testid={`${scope}-name`}
        />
      </div>

      <div className="guideline-input">
        <label htmlFor={`${scope}-full-name`} className="guideline-input__label">
          Tên pháp lý / đầy đủ
        </label>
        <input
          className="guideline-input__field"
          id={`${scope}-full-name`}
          name="fullName"
          defaultValue={partner?.fullName ?? ""}
          placeholder="Công ty TNHH / Cổ phần... (dùng xuất hóa đơn)"
          maxLength={200}
          data-testid={`${scope}-full-name`}
        />
      </div>

      <div className="guideline-input">
        <label htmlFor={`${scope}-tax-code`} className="guideline-input__label">
          Mã số thuế
        </label>
        <input
          className="guideline-input__field"
          id={`${scope}-tax-code`}
          name="taxCode"
          defaultValue={partner?.taxCode ?? ""}
          placeholder="Nhập mã số thuế..."
          data-testid={`${scope}-tax-code`}
        />
      </div>
    </>
  );
}

function PartnerRolePicker({
  scope,
  roles,
  onToggle,
}: {
  scope: string;
  roles: PartnerRole[];
  onToggle: (role: PartnerRole) => void;
}) {
  return (
    <div className="button-group" data-testid={`${scope}-roles`}>
      <label
        className={`option-btn ${roles.includes("customer") ? "option-btn--active" : ""}`}
        data-testid={`${scope}-btn-customer`}
        style={{ cursor: "pointer", display: "inline-flex", alignItems: "center" }}
      >
        <input
          type="checkbox"
          name="roles"
          value="customer"
          checked={roles.includes("customer")}
          onChange={() => onToggle("customer")}
          data-testid={`${scope}-role-customer`}
          style={{ marginRight: 6 }}
        />
        Khách hàng
      </label>
      <label
        className={`option-btn ${roles.includes("supplier") ? "option-btn--active" : ""}`}
        data-testid={`${scope}-btn-supplier`}
        style={{ cursor: "pointer", display: "inline-flex", alignItems: "center" }}
      >
        <input
          type="checkbox"
          name="roles"
          value="supplier"
          checked={roles.includes("supplier")}
          onChange={() => onToggle("supplier")}
          data-testid={`${scope}-role-supplier`}
          style={{ marginRight: 6 }}
        />
        Nhà cung cấp
      </label>
    </div>
  );
}

function PartnerCustomerFields({
  scope,
  bothRoles,
  customerMode,
  onCustomerMode,
  salespersonId,
  salespeople,
}: {
  scope: string;
  bothRoles: boolean;
  customerMode: PaymentMode;
  onCustomerMode: (mode: PaymentMode) => void;
  salespersonId: string;
  salespeople: { id: string; name: string }[];
}) {
  return (
    <div data-role="customer" className="choice-stack">
      <div className="guideline-input">
        <label htmlFor={`${scope}-customer-payment-mode`} className="guideline-input__label">
          Hình thức thanh toán KH
        </label>
        {bothRoles ? (
          <>
            <input type="hidden" name="customerPaymentMode" value="postpaid" />
            <input
              type="text"
              className="guideline-input__field"
              value={PAYMENT_LABEL.postpaid}
              readOnly
              disabled
            />
          </>
        ) : (
          <select
            id={`${scope}-customer-payment-mode`}
            name="customerPaymentMode"
            className="guideline-input__field"
            value={customerMode}
            onChange={(e) => onCustomerMode(e.target.value as PaymentMode)}
            data-testid={`${scope}-customer-payment-mode`}
          >
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {PAYMENT_LABEL[mode]}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="guideline-input">
        <label htmlFor={`${scope}-salesperson`} className="guideline-input__label">
          Phụ trách
        </label>
        <select
          className="guideline-input__field"
          id={`${scope}-salesperson`}
          name="salespersonId"
          defaultValue={salespersonId}
          aria-label="Phụ trách"
          data-testid={`${scope}-salesperson`}
        >
          <option value="">Phụ trách</option>
          {salespeople.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function PartnerSupplierFields({
  scope,
  bothRoles,
  supplierMode,
  onSupplierMode,
  kindForSave,
}: {
  scope: string;
  bothRoles: boolean;
  supplierMode: PaymentMode;
  onSupplierMode: (mode: PaymentMode) => void;
  kindForSave: SupplierKind;
}) {
  return (
    <div data-role="supplier" className="choice-stack">
      <div className="guideline-input">
        <label htmlFor={`${scope}-supplier-kind`} className="guideline-input__label">
          Loại nhà cung cấp
        </label>
        <select
          id={`${scope}-supplier-kind`}
          name="supplierKind"
          className="guideline-input__field"
          value={kindForSave}
          onChange={() => {}}
          data-testid={`${scope}-supplier-kind`}
        >
          <option value={kindForSave}>{SUPPLIER_KIND_LABEL[kindForSave]}</option>
        </select>
      </div>

      <div className="guideline-input">
        <label htmlFor={`${scope}-supplier-payment-mode`} className="guideline-input__label">
          Hình thức thanh toán NCC
        </label>
        {bothRoles || kindForSave === "silk" ? (
          <>
            <input type="hidden" name="supplierPaymentMode" value="postpaid" />
            <input
              type="text"
              className="guideline-input__field"
              value={PAYMENT_LABEL.postpaid}
              readOnly
              disabled
            />
          </>
        ) : (
          <select
            id={`${scope}-supplier-payment-mode`}
            name="supplierPaymentMode"
            className="guideline-input__field"
            value={supplierMode}
            onChange={(e) => onSupplierMode(e.target.value as PaymentMode)}
            data-testid={`${scope}-supplier-payment-mode`}
          >
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {PAYMENT_LABEL[mode]}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );
}

export function PartnerForm({
  scope,
  intent,
  partner,
  salespeople,
  onCancel,
}: {
  scope: string;
  intent: "create_partner" | "update_partner";
  partner: PartnerRow | null;
  salespeople: { id: string; name: string }[];
  onCancel?: () => void;
}) {
  const [roles, setRoles] = useState<PartnerRole[]>(
    partner === null ? [] : rolesOf(partner),
  );
  const [customerMode, setCustomerMode] = useState<PaymentMode>(
    partner?.customer?.paymentMode ?? "prepaid",
  );
  const [supplierMode, setSupplierMode] = useState<PaymentMode>(
    partner?.supplier?.paymentMode ?? "prepaid",
  );

  const creating = partner === null;
  const bothRoles = roles.includes("customer") && roles.includes("supplier");
  const kindForSave: SupplierKind = partner?.supplier?.kind === "silk" ? "silk" : "material";

  const toggleRole = (role: PartnerRole) => {
    setRoles((current) => {
      const next = current.includes(role)
        ? current.filter((item) => item !== role)
        : [...current, role];
      if (next.includes("customer") && next.includes("supplier")) {
        setCustomerMode("postpaid");
        setSupplierMode("postpaid");
      }
      return next;
    });
  };

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {partner === null ? null : <input type="hidden" name="id" value={partner.id} />}
      <div className="drawer-form__body">
        <PartnerIdentityFields scope={scope} partner={partner} />
        <PartnerRolePicker scope={scope} roles={roles} onToggle={toggleRole} />

        {roles.includes("customer") ? (
          <PartnerCustomerFields
            scope={scope}
            bothRoles={bothRoles}
            customerMode={customerMode}
            onCustomerMode={setCustomerMode}
            salespersonId={partner?.customer?.salespersonId ?? ""}
            salespeople={salespeople}
          />
        ) : null}

        {roles.includes("supplier") ? (
          <PartnerSupplierFields
            scope={scope}
            bothRoles={bothRoles}
            supplierMode={supplierMode}
            onSupplierMode={setSupplierMode}
            kindForSave={kindForSave}
          />
        ) : null}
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
          aria-label={creating ? "Thêm" : "Lưu"}
          title={creating ? "Thêm" : "Lưu"}
          data-testid={creating ? "create-partner-submit" : "save-partner"}
        >
          {creating ? "Thêm" : "Lưu"}
        </button>
      </div>
    </Form>
  );
}
