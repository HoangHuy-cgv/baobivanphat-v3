import { Form } from "react-router";

import type { PartnerRow } from "../../model/partner.ts";
import { labelFor } from "../../../../labels/index.ts";
import { pillClassName } from "../../../platform/public.ts";
import { SUPPLIER_KIND_LABEL, STATUS_LABEL, TERM } from "../labels.ts";
import {
  PARTNER_LIST_LABEL,
  partnerListClass,
  partnerTermsLabel,
} from "./list.ts";

export function PartnerViewDrawer({
  partner,
  salespeople,
  canEdit,
  canDeactivate,
  redactSupplier = false,
  onEdit,
}: {
  partner: PartnerRow;
  salespeople: { id: string; name: string }[];
  canEdit: boolean;
  canDeactivate: boolean;
  redactSupplier?: boolean;
  onEdit: () => void;
}) {
  const salesperson = salespeople.find(
    (p) => p.id === partner.customer?.salespersonId,
  );
  const listClass = partnerListClass(partner);

  return (
    <div className="drawer-view">
      <div className="drawer-view__body">
        <dl className="catalog-spec-grid">
          <div className="catalog-spec-item">
            <dt>{labelFor("field", "partner_class")}</dt>
            <dd>
              {listClass === "none" ? "—" : PARTNER_LIST_LABEL[listClass]}
            </dd>
          </div>
          <div className="catalog-spec-item">
            <dt>{labelFor("field", "status")}</dt>
            <dd>
              <span className={pillClassName(partner.status)}>
                {STATUS_LABEL[partner.status]}
              </span>
            </dd>
          </div>

          {partner.customer || (!redactSupplier && partner.supplier) ? (
            <div className="catalog-spec-item">
              <dt>Điều khoản</dt>
              <dd>{partnerTermsLabel(partner, redactSupplier)}</dd>
            </div>
          ) : null}

          {partner.customer ? (
            <div className="catalog-spec-item">
              <dt>Phụ trách</dt>
              <dd>{salesperson ? salesperson.name : "—"}</dd>
            </div>
          ) : null}

          {!redactSupplier && partner.supplier ? (
            <div className="catalog-spec-item">
              <dt>{labelFor("field", "partner_kind")}</dt>
              <dd>{SUPPLIER_KIND_LABEL[partner.supplier.kind]}</dd>
            </div>
          ) : null}

          {partner.contactName ? (
            <div className="catalog-spec-item">
              <dt>{TERM.contact_name}</dt>
              <dd>{partner.contactName}</dd>
            </div>
          ) : null}

          {partner.contactPhone ? (
            <div className="catalog-spec-item">
              <dt>{TERM.contact_phone}</dt>
              <dd className="num">{partner.contactPhone}</dd>
            </div>
          ) : null}

          {partner.shippingAddress ? (
            <div className="catalog-spec-item catalog-spec-item--full">
              <dt>{TERM.shipping_address}</dt>
              <dd>{partner.shippingAddress}</dd>
            </div>
          ) : null}

          {partner.customer && partner.brands.length > 0 ? (
            <div className="catalog-spec-item catalog-spec-item--full">
              <dt>{labelFor("entity", "brand")}</dt>
              <dd>{partner.brands.join(", ")}</dd>
            </div>
          ) : null}
        </dl>

        {partner.fullName || partner.taxCode ? (
          <details className="catalog-details">
            <summary>Thông tin pháp lý</summary>
            <dl className="catalog-spec-grid">
              {partner.fullName ? (
                <div className="catalog-spec-item catalog-spec-item--full">
                  <dt>Tên pháp lý</dt>
                  <dd>{partner.fullName}</dd>
                </div>
              ) : null}
              {partner.taxCode ? (
                <div className="catalog-spec-item catalog-spec-item--full">
                  <dt>{labelFor("field", "tax_code")}</dt>
                  <dd>{partner.taxCode}</dd>
                </div>
              ) : null}
            </dl>
          </details>
        ) : null}
      </div>

      {(canDeactivate && partner.status === "active") || canEdit ? (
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
                  {TERM.deactivate_partner}
                </button>
              </Form>
            ) : null}
          </div>
          {canEdit ? (
            <div className="drawer-footer__actions">
              <button
                type="button"
                className="button button--primary"
                onClick={onEdit}
              >
                Sửa
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
