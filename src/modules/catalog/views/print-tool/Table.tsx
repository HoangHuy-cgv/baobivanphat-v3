import type { RefObject } from "react";

import type { PartnerRow } from "../../model/partner.ts";
import type { PrintToolRow } from "../../model/print-tool.ts";
import { CatalogTable } from "../../../platform/public.ts";
import { LABEL, PRINT_TOOL_LOCATION_LABEL, TERM } from "../labels.ts";

export function PrintToolTable({
  printTools,
  total,
  partners,
  start,
  wrapRef,
  padY,
  onSelect,
}: {
  printTools: PrintToolRow[];
  total: number;
  partners: PartnerRow[];
  start: number;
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
      headers={[
        <th key="print-tool-code" style={{ width: "140px" }}>
          {TERM.print_tool_code}
        </th>,
        <th key="product">{LABEL.product}</th>,
        <th key="customer">{LABEL.customer}</th>,
        <th key="print-tool-location" style={{ width: "160px" }}>
          {TERM.print_tool_location}
        </th>,
      ]}
    >
      {printTools.map((tool, index) => {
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
            <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
              {start + index + 1}
            </td>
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
