import type { RefObject } from "react";

import { rolesOf, type PartnerRow } from "../../model/partner.ts";
import { labelFor } from "../../../../labels/index.ts";
import { CatalogTable } from "../../../platform/public.ts";
import { LABEL } from "../labels.ts";
import { PARTNER_LIST_LABEL, partnerListClass, partnerTermsLabel } from "./list.ts";

export function PartnerTable({
  partners,
  total,
  salespeople,
  redactSupplier = false,
  wrapRef,
  padY,
  onSelect,
}: {
  partners: PartnerRow[];
  total: number;
  salespeople: { id: string; name: string }[];
  redactSupplier?: boolean;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onSelect: (partner: PartnerRow) => void;
}) {
  return (
    <CatalogTable
      testId="partner-list"
      wrapRef={wrapRef}
      padY={padY}
      total={total}
      label="Danh sách đối tác"
      headers={[
        <th scope="col" key="partner">{LABEL.partner}</th>,
        <th scope="col" key="partner-class">{labelFor("field", "partner_class")}</th>,
        <th scope="col" key="terms" style={{ width: "150px" }}>
          Điều khoản
        </th>,
        <th scope="col" key="salesperson" style={{ width: "180px" }}>
          Phụ trách
        </th>,
      ]}
    >
      {partners.map((partner) => {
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
      })}
    </CatalogTable>
  );
}
