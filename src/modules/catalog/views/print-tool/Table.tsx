import type { RefObject } from "react";

import type { PartnerRow } from "../../model/partner.ts";
import type { PrintToolRow } from "../../model/print-tool.ts";
import { CatalogTable } from "../../../platform/public.ts";
import { LABEL, PRINT_TOOL_LOCATION_LABEL, TERM } from "../labels.ts";

export function PrintToolTable({
  printTools,
  total,
  partners,
  wrapRef,
  padY,
  onSelect,
}: {
  printTools: PrintToolRow[];
  total: number;
  partners: PartnerRow[];
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onSelect: (tool: PrintToolRow) => void;
}) {
  return (
    <CatalogTable
      testId="print-tool-list"
      wrapRef={wrapRef}
      padY={padY}
      total={total}
      label="Danh sách trục in"
      headers={[
        <th scope="col" key="print-tool-code" style={{ width: "140px" }}>
          {TERM.print_tool_code}
        </th>,
        <th scope="col" key="product">{LABEL.product}</th>,
        <th scope="col" key="customer">{LABEL.customer}</th>,
        <th scope="col" key="print-tool-location" style={{ width: "160px" }}>
          {TERM.print_tool_location}
        </th>,
      ]}
    >
      {printTools.map((tool) => {
        const customer = partners.find((partner) => partner.id === tool.partnerId);
        return (
          <tr
            key={tool.id}
            className="catalog-table__row"
            data-testid="print-tool-row"
            data-print-tool-code={tool.code}
            data-print-tool-id={tool.id}
            data-location={tool.location}
            onClick={() => onSelect(tool)}
          >
            <td>
              <code className="code">{tool.code}</code>
            </td>
            <td>{tool.product}</td>
            <td data-testid="print-tool-customer">{customer ? customer.name : ""}</td>
            <td>{PRINT_TOOL_LOCATION_LABEL[tool.location]}</td>
          </tr>
        );
      })}
    </CatalogTable>
  );
}
