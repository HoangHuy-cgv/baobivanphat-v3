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
import { DrawerFooter } from "../../../platform/public.ts";
import { LABEL, PAYMENT_LABEL, SUPPLIER_KIND_LABEL, TERM } from "../labels.ts";

function PartnerIdentityFields({
  scope,
  partner,
}: {
  scope: string;
  partner: PartnerRow | null;
}) {
  return (
    <>
      <label className="field">
        <span className="field__label">
          {labelFor("field", "partner_name")}
        </span>
        <input
          className="field__input"
          id={`${scope}-name`}
          name="name"
          aria-label={labelFor("field", "partner_name")}
          defaultValue={partner?.name ?? ""}
          placeholder="Tên đối tác ngắn gọn (vd: An Nhiên)..."
          required
          maxLength={200}
          data-testid={`${scope}-name`}
        />
      </label>

      <div className="catalog-grid-wide-narrow">
        <label className="field">
          <span className="field__label">Tên pháp lý</span>
          <input
            className="field__input"
            id={`${scope}-full-name`}
            name="fullName"
            aria-label="Tên pháp lý"
            defaultValue={partner?.fullName ?? ""}
            placeholder="Tên pháp lý (xuất hóa đơn)..."
            maxLength={200}
            data-testid={`${scope}-full-name`}
          />
        </label>
        <label className="field">
          <span className="field__label">{labelFor("field", "tax_code")}</span>
          <input
            className="field__input"
            id={`${scope}-tax-code`}
            name="taxCode"
            aria-label={labelFor("field", "tax_code")}
            defaultValue={partner?.taxCode ?? ""}
            placeholder={`${labelFor("field", "tax_code")}...`}
            data-testid={`${scope}-tax-code`}
          />
        </label>
      </div>
      <div className="catalog-grid-2">
        <label className="field">
          <span className="field__label">{TERM.contact_name}</span>
          <input
            className="field__input"
            id={`${scope}-contact-name`}
            name="contactName"
            aria-label={TERM.contact_name}
            defaultValue={partner?.contactName ?? ""}
            placeholder={`${TERM.contact_name}...`}
            maxLength={200}
            data-testid={`${scope}-contact-name`}
          />
        </label>
        <label className="field">
          <span className="field__label">{TERM.contact_phone}</span>
          <input
            className="field__input"
            id={`${scope}-contact-phone`}
            name="contactPhone"
            aria-label={TERM.contact_phone}
            defaultValue={partner?.contactPhone ?? ""}
            placeholder={`${TERM.contact_phone}...`}
            maxLength={40}
            data-testid={`${scope}-contact-phone`}
          />
        </label>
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
    <div className="catalog-chip-row" data-testid={`${scope}-roles`}>
      <label
        className={`option-btn ${roles.includes("customer") ? "option-btn--active" : ""}`}
        data-testid={`${scope}-btn-customer`}
      >
        <input
          type="checkbox"
          className="catalog-chip__input"
          name="roles"
          value="customer"
          checked={roles.includes("customer")}
          onChange={() => onToggle("customer")}
          data-testid={`${scope}-role-customer`}
        />
        {LABEL.customer}
      </label>
      <label
        className={`option-btn ${roles.includes("supplier") ? "option-btn--active" : ""}`}
        data-testid={`${scope}-btn-supplier`}
      >
        <input
          type="checkbox"
          className="catalog-chip__input"
          name="roles"
          value="supplier"
          checked={roles.includes("supplier")}
          onChange={() => onToggle("supplier")}
          data-testid={`${scope}-role-supplier`}
        />
        {LABEL.supplier}
      </label>
    </div>
  );
}

function LockedCredit({ name }: { name: string }) {
  return (
    <>
      <input type="hidden" name={name} value="credit" />
      <label className="field">
        <span className="field__label">Hình thức thanh toán NCC</span>
        <input
          type="text"
          className="field__input"
          aria-label="Hình thức thanh toán NCC"
          value={PAYMENT_LABEL.credit}
          readOnly
          disabled
        />
      </label>
    </>
  );
}

function PaymentModeSelect({
  id,
  name,
  testId,
  ariaLabel,
  value,
  onChange,
}: {
  id: string;
  name: string;
  testId: string;
  ariaLabel: string;
  value: PaymentMode;
  onChange: (mode: PaymentMode) => void;
}) {
  return (
    <label className="field">
      <span className="field__label">{ariaLabel}</span>
      <select
        id={id}
        name={name}
        aria-label={ariaLabel}
        className="field__input"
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
    </label>
  );
}

function PartnerCustomerFields({
  scope,
  customerMode,
  onCustomerMode,
  salespersonId,
  salespeople,
  brands,
  shippingAddress,
  isSales,
}: {
  scope: string;
  customerMode: PaymentMode;
  onCustomerMode: (mode: PaymentMode) => void;
  salespersonId: string;
  salespeople: { id: string; name: string }[];
  brands: string[];
  shippingAddress: string;
  isSales: boolean;
}) {
  return (
    <div data-role="customer" className="choice-stack">
      <div className="catalog-grid-2">
        <PaymentModeSelect
          id={`${scope}-customer-payment-mode`}
          name="customerPaymentMode"
          testId={`${scope}-customer-payment-mode`}
          ariaLabel="Hình thức thanh toán KH"
          value={customerMode}
          onChange={onCustomerMode}
        />

        {isSales && salespeople[0] ? (
          <>
            <input
              type="hidden"
              name="salespersonId"
              value={salespersonId || salespeople[0].id}
            />
            <label className="field">
              <span className="field__label">Phụ trách</span>
              <input
                id={`${scope}-salesperson`}
                type="text"
                className="field__input"
                aria-label="Phụ trách"
                value={salespeople[0].name}
                readOnly
                disabled
                data-testid={`${scope}-salesperson`}
              />
            </label>
          </>
        ) : (
          <label className="field">
            <span className="field__label">Phụ trách</span>
            <select
              className="field__input"
              id={`${scope}-salesperson`}
              name="salespersonId"
              defaultValue={salespersonId}
              aria-label="Phụ trách"
              data-testid={`${scope}-salesperson`}
            >
              <option value="">Phụ trách…</option>
              {salespeople.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <label className="field">
        <span className="field__label">Thương hiệu gợi ý</span>
        <input
          id={`${scope}-brands`}
          name="brands"
          aria-label="Thương hiệu gợi ý"
          className="field__input"
          defaultValue={brands.join(", ")}
          placeholder="Thương hiệu gợi ý (cách nhau dấu phẩy)..."
          data-testid={`${scope}-brands`}
        />
      </label>

      <label className="field">
        <span className="field__label">{TERM.shipping_address}</span>
        <input
          className="field__input"
          id={`${scope}-shipping-address`}
          name="shippingAddress"
          aria-label={TERM.shipping_address}
          defaultValue={shippingAddress}
          placeholder={`${TERM.shipping_address}...`}
          maxLength={400}
          data-testid={`${scope}-shipping-address`}
        />
      </label>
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
    <div data-role="supplier" className="catalog-grid-2">
      <label className="field">
        <span className="field__label">
          {labelFor("field", "partner_kind")}
        </span>
        <select
          id={`${scope}-supplier-kind`}
          name="supplierKind"
          aria-label={labelFor("field", "partner_kind")}
          className="field__input"
          value={kindForSave}
          onChange={() => {}}
          data-testid={`${scope}-supplier-kind`}
        >
          <option value={kindForSave}>
            {SUPPLIER_KIND_LABEL[kindForSave]}
          </option>
        </select>
      </label>

      {kindForSave === "silk" ? (
        <LockedCredit name="supplierPaymentMode" />
      ) : (
        <PaymentModeSelect
          id={`${scope}-supplier-payment-mode`}
          name="supplierPaymentMode"
          testId={`${scope}-supplier-payment-mode`}
          ariaLabel="Hình thức thanh toán NCC"
          value={supplierMode}
          onChange={onSupplierMode}
        />
      )}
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
  const kindForSave: SupplierKind =
    partner?.supplier?.kind === "silk" ? "silk" : "material";

  const toggleRole = (role: PartnerRole) => {
    setRoles((current) =>
      current.includes(role)
        ? current.filter((item) => item !== role)
        : [...current, role],
    );
  };

  return (
    <Form method="post" className="partner-drawer-form" data-testid={scope}>
      <input type="hidden" name="intent" value={intent} />
      {partner === null ? null : (
        <input type="hidden" name="id" value={partner.id} />
      )}
      {partner === null ? null : (
        <input type="hidden" name="updatedAt" value={partner.updatedAt} />
      )}
      <div className="drawer-form__body">
        <PartnerIdentityFields scope={scope} partner={partner} />
        {isSales ? (
          <input type="hidden" name="roles" value="customer" />
        ) : (
          <PartnerRolePicker
            scope={scope}
            roles={roles}
            onToggle={toggleRole}
          />
        )}

        {roles.includes("customer") &&
        (canEditCustomer || partner?.customer !== null) ? (
          <PartnerCustomerFields
            scope={scope}
            customerMode={customerMode}
            onCustomerMode={setCustomerMode}
            salespersonId={partner?.customer?.salespersonId ?? ""}
            salespeople={salespeople}
            brands={partner?.brands ?? []}
            shippingAddress={partner?.shippingAddress ?? ""}
            isSales={isSales}
          />
        ) : null}

        {!isSales &&
        roles.includes("supplier") &&
        (canEditSupplier || partner?.supplier !== null) ? (
          <PartnerSupplierFields
            scope={scope}
            supplierMode={supplierMode}
            onSupplierMode={setSupplierMode}
            kindForSave={kindForSave}
          />
        ) : null}
      </div>

      <DrawerFooter
        onCancel={onCancel}
        submitLabel={creating ? "Thêm" : TERM.save}
        submitTestId={creating ? "create-partner-submit" : "save-partner"}
      />
    </Form>
  );
}
