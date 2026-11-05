import { useState } from "react";
import { Form } from "react-router";

import {
  PAYMENT_MODES,
  rolesOf,
  type PartnerRole,
  type PartnerRow,
  type PaymentMode,
  type SupplierKind,
} from "../model/partner.ts";
import {
  LABEL,
  PAYMENT_LABEL,
  STATUS_LABEL,
  SUPPLIER_KIND_LABEL,
  TERM,
} from "./labels.ts";

export type PartnerListClass = "customer" | "supplier" | "partner" | "none";

export const PARTNER_LIST_LABEL: Record<Exclude<PartnerListClass, "none">, string> = {
  customer: LABEL.customer,
  supplier: LABEL.supplier,
  partner: LABEL.partner,
};

export function partnerListClass(partner: PartnerRow): PartnerListClass {
  if (partner.customer && partner.supplier) return "partner";
  if (partner.customer) return "customer";
  if (partner.supplier) return "supplier";
  return "none";
}

export function partnerTermsLabel(partner: PartnerRow): string {
  if (partner.customer && partner.supplier) return PAYMENT_LABEL.postpaid;
  if (partner.customer) return PAYMENT_LABEL[partner.customer.paymentMode];
  if (partner.supplier) return PAYMENT_LABEL[partner.supplier.paymentMode];
  return "—";
}

export function PartnerViewDrawer({
  partner,
  salespeople,
  canEdit,
  canDeactivate,
  onClose,
  onEdit,
}: {
  partner: PartnerRow;
  salespeople: { id: string; name: string }[];
  canEdit: boolean;
  canDeactivate: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const salesperson = salespeople.find((p) => p.id === partner.customer?.salespersonId);
  const listClass = partnerListClass(partner);

  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="property-list">
          <div className="property-item">
            <dt>Mã</dt>
            <dd>
              <code className="code">{partner.code}</code>
            </dd>
          </div>
          <div className="property-item">
            <dt>Trạng thái</dt>
            <dd>
              <span className={`status-badge status-badge--${partner.status}`}>
                {STATUS_LABEL[partner.status]}
              </span>
            </dd>
          </div>
          <div className="property-item">
            <dt>Tên ngắn</dt>
            <dd className="property-item__name">{partner.name}</dd>
          </div>
          <div className="property-item">
            <dt>Tên pháp lý</dt>
            <dd>{partner.fullName || "—"}</dd>
          </div>
          <div className="property-item">
            <dt>Mã số thuế</dt>
            <dd>{partner.taxCode ?? "—"}</dd>
          </div>
          <div className="property-item">
            <dt>Phân loại</dt>
            <dd>
              <span>{listClass === "none" ? "—" : PARTNER_LIST_LABEL[listClass]}</span>
            </dd>
          </div>

          {partner.customer && partner.supplier ? (
            <div className="property-item">
              <dt>Điều khoản</dt>
              <dd>{PAYMENT_LABEL.postpaid}</dd>
            </div>
          ) : partner.customer ? (
            <div className="property-item">
              <dt>Điều khoản</dt>
              <dd>{PAYMENT_LABEL[partner.customer.paymentMode]}</dd>
            </div>
          ) : partner.supplier ? (
            <div className="property-item">
              <dt>Điều khoản</dt>
              <dd>{PAYMENT_LABEL[partner.supplier.paymentMode]}</dd>
            </div>
          ) : null}

          {partner.customer ? (
            <div className="property-item">
              <dt>Phụ trách</dt>
              <dd>{salesperson ? salesperson.name : "—"}</dd>
            </div>
          ) : null}

          {partner.supplier ? (
            <div className="property-item">
              <dt>Loại NCC</dt>
              <dd>{SUPPLIER_KIND_LABEL[partner.supplier.kind]}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="drawer-footer drawer-footer--between">
        <div>
          {canDeactivate && partner.status === "active" ? (
            <Form method="post" data-testid="deactivate-partner-form">
              <input type="hidden" name="intent" value="deactivate_partner" />
              <input type="hidden" name="id" value={partner.id} />
              <button
                className="button button--danger"
                type="submit"
                aria-label={TERM.deactivate_partner}
                title={TERM.deactivate_partner}
                data-testid="deactivate-partner"
              >
                Ngưng dùng
              </button>
            </Form>
          ) : null}
        </div>
        <div className="drawer-footer__actions">
          {canEdit ? (
            <button
              type="button"
              className="button button--primary"
              onClick={onEdit}
            >
              Sửa
            </button>
          ) : null}
        </div>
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
              onChange={() => toggleRole("customer")}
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
              onChange={() => toggleRole("supplier")}
              data-testid={`${scope}-role-supplier`}
              style={{ marginRight: 6 }}
            />
            Nhà cung cấp
          </label>
        </div>

        {roles.includes("customer") ? (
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
                  onChange={(e) => setCustomerMode(e.target.value as PaymentMode)}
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
                defaultValue={partner?.customer?.salespersonId ?? ""}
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
        ) : null}

        {roles.includes("supplier") ? (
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
                  onChange={(e) => setSupplierMode(e.target.value as PaymentMode)}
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
