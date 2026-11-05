import { Form } from "react-router";

import type { PartnerRow } from "../../model/partner.ts";
import { PAYMENT_LABEL, SUPPLIER_KIND_LABEL, STATUS_LABEL, TERM } from "../labels.ts";
import { PARTNER_LIST_LABEL, partnerListClass } from "./list.ts";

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
