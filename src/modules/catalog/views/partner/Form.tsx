import { useState } from "react";
import { Form } from "react-router";

import {
  PAYMENT_MODES,
  isPaymentMode,
  rolesOf,
  type PartnerRole,
  type PartnerRow,
  type PaymentMode,
  type SupplierKind,
} from "../../model/partner.ts";
import { labelFor } from "../../../../labels/index.ts";
import { LABEL, PAYMENT_LABEL, SUPPLIER_KIND_LABEL, TERM } from "../labels.ts";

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
          {labelFor("field", "tax_code")}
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
        {LABEL.customer}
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
        {LABEL.supplier}
      </label>
    </div>
  );
}

function LockedPostpaid({ name }: { name: string }) {
  return (
    <>
      <input type="hidden" name={name} value="postpaid" />
      <input
        type="text"
        className="guideline-input__field"
        value={PAYMENT_LABEL.postpaid}
        readOnly
        disabled
      />
    </>
  );
}

function PaymentModeSelect({
  id,
  name,
  testId,
  value,
  onChange,
}: {
  id: string;
  name: string;
  testId: string;
  value: PaymentMode;
  onChange: (mode: PaymentMode) => void;
}) {
  return (
    <select
      id={id}
      name={name}
      className="guideline-input__field"
      value={value}
      onChange={(event) => {
        const next = event.target.value;
        if (isPaymentMode(next)) onChange(next);
      }}
      data-testid={testId}
    >
      {PAYMENT_MODES.map((mode) => (
        <option key={mode} value={mode}>
          {PAYMENT_LABEL[mode]}
        </option>
      ))}
    </select>
  );
}

function PartnerCustomerFields({
  scope,
  customerMode,
  onCustomerMode,
  salespersonId,
  salespeople,
  brands,
  isSales,
}: {
  scope: string;
  customerMode: PaymentMode;
  onCustomerMode: (mode: PaymentMode) => void;
  salespersonId: string;
  salespeople: { id: string; name: string }[];
  brands: string[];
  isSales: boolean;
}) {
  return (
    <div data-role="customer" className="choice-stack">
      <div className="guideline-input">
        <label htmlFor={`${scope}-customer-payment-mode`} className="guideline-input__label">
          Hình thức thanh toán KH
        </label>
        <PaymentModeSelect
          id={`${scope}-customer-payment-mode`}
          name="customerPaymentMode"
          testId={`${scope}-customer-payment-mode`}
          value={customerMode}
          onChange={onCustomerMode}
        />
      </div>

      <div className="guideline-input">
        <label htmlFor={`${scope}-salesperson`} className="guideline-input__label">
          Phụ trách
        </label>
        {isSales && salespeople[0] ? (
          <>
            <input type="hidden" name="salespersonId" value={salespersonId || salespeople[0].id} />
            <input
              id={`${scope}-salesperson`}
              type="text"
              className="guideline-input__field"
              value={salespeople[0].name}
              readOnly
              disabled
              data-testid={`${scope}-salesperson`}
            />
          </>
        ) : (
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
        )}
      </div>

      <div className="guideline-input">
        <label htmlFor={`${scope}-brands`} className="guideline-input__label">
          Thương hiệu gợi ý
        </label>
        <input
          id={`${scope}-brands`}
          name="brands"
          className="guideline-input__field"
          defaultValue={brands.join(", ")}
          placeholder="Nhập thương hiệu, cách nhau dấu phẩy..."
          data-testid={`${scope}-brands`}
        />
      </div>
    </div>
  );
}

function PartnerSupplierFields({
  scope,
  supplierMode,
  onSupplierMode,
  kindForSave,
}: {
  scope: string;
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
        {kindForSave === "silk" ? (
          <LockedPostpaid name="supplierPaymentMode" />
        ) : (
          <PaymentModeSelect
            id={`${scope}-supplier-payment-mode`}
            name="supplierPaymentMode"
            testId={`${scope}-supplier-payment-mode`}
            value={supplierMode}
            onChange={onSupplierMode}
          />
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
  canEditCustomer = true,
  canEditSupplier = true,
  isSales = false,
  onCancel,
}: {
  scope: string;
  intent: "create_partner" | "update_partner";
  partner: PartnerRow | null;
  salespeople: { id: string; name: string }[];
  canEditCustomer?: boolean;
  canEditSupplier?: boolean;
  isSales?: boolean;
  onCancel?: () => void;
}) {
  const [roles, setRoles] = useState<PartnerRole[]>(() => {
    if (partner !== null) {
      const existing = rolesOf(partner);
      if (isSales) return existing.filter((r) => r === "customer");
      return existing;
    }
    return isSales ? ["customer"] : [];
  });
  const [customerMode, setCustomerMode] = useState<PaymentMode>(
    partner?.customer?.paymentMode ?? "prepaid",
  );
  const [supplierMode, setSupplierMode] = useState<PaymentMode>(
    partner?.supplier?.paymentMode ?? "prepaid",
  );

  const creating = partner === null;
  const kindForSave: SupplierKind = partner?.supplier?.kind === "silk" ? "silk" : "material";

  const toggleRole = (role: PartnerRole) => {
    setRoles((current) =>
      current.includes(role) ? current.filter((item) => item !== role) : [...current, role],
    );
  };

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {partner === null ? null : <input type="hidden" name="id" value={partner.id} />}
      <div className="drawer-form__body">
        <PartnerIdentityFields scope={scope} partner={partner} />
        {isSales ? (
          <input type="hidden" name="roles" value="customer" />
        ) : (
          <PartnerRolePicker scope={scope} roles={roles} onToggle={toggleRole} />
        )}

        {roles.includes("customer") && (canEditCustomer || partner?.customer !== null) ? (
          <PartnerCustomerFields
            scope={scope}
            customerMode={customerMode}
            onCustomerMode={setCustomerMode}
            salespersonId={partner?.customer?.salespersonId ?? ""}
            salespeople={salespeople}
            brands={partner?.brands ?? []}
            isSales={isSales}
          />
        ) : null}

        {!isSales && roles.includes("supplier") && (canEditSupplier || partner?.supplier !== null) ? (
          <PartnerSupplierFields
            scope={scope}
            supplierMode={supplierMode}
            onSupplierMode={setSupplierMode}
            kindForSave={kindForSave}
          />
        ) : null}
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
          aria-label={creating ? "Thêm" : TERM.save}
          title={creating ? "Thêm" : TERM.save}
          data-testid={creating ? "create-partner-submit" : "save-partner"}
        >
          {creating ? "Thêm" : TERM.save}
        </button>
      </div>
    </Form>
  );
}
