import type { CSSProperties, RefObject } from "react";

import { rolesOf, type PartnerRow } from "../../model/partner.ts";
import { labelFor } from "../../../../labels/index.ts";
import { LABEL } from "../labels.ts";
import { PARTNER_LIST_LABEL, partnerListClass, partnerTermsLabel } from "./list.ts";

export function PartnerTable({
  partners,
  total,
  salespeople,
  redactSupplier = false,
  start,
  wrapRef,
  padY,
  onSelect,
}: {
  partners: PartnerRow[];
  total: number;
  salespeople: { id: string; name: string }[];
  redactSupplier?: boolean;
  start: number;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onSelect: (partner: PartnerRow) => void;
}) {
  return (
    <div
      className="catalog-table-wrap"
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as CSSProperties}
    >
      <table className="catalog-table" data-testid="partner-list">
        <thead>
          <tr>
            <th style={{ width: "56px", textAlign: "center" }}>STT</th>
            <th>{LABEL.partner}</th>
            <th>{labelFor("field", "partner_class")}</th>
            <th style={{ width: "150px" }}>Điều khoản</th>
            <th style={{ width: "180px" }}>Phụ trách</th>
          </tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td colSpan={5} className="catalog-table__empty">
                Không có dữ liệu phù hợp
              </td>
            </tr>
          ) : (
            partners.map((partner, index) => {
              const roles = rolesOf(partner);
              const salesperson = salespeople.find(
                (person) => person.id === partner.customer?.salespersonId,
              );
              const listClass = partnerListClass(partner);
              return (
                <tr
                  key={partner.id}
                  className="catalog-table__row"
                  data-testid="partner-row"
                  data-partner-code={partner.code}
                  data-partner-id={partner.id}
                  data-partner-roles={roles.join(",")}
                  data-partner-status={partner.status}
                  onClick={() => onSelect(partner)}
                >
                  <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                    {start + index + 1}
                  </td>
                  <td>
                    <span className="partner-table__name">{partner.name}</span>
                  </td>
                  <td>{listClass === "none" ? "—" : PARTNER_LIST_LABEL[listClass]}</td>
                  <td>
                    <span className="partner-table__terms">
                      {partnerTermsLabel(partner, redactSupplier)}
                    </span>
                  </td>
                  <td>{salesperson ? salesperson.name : "—"}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
