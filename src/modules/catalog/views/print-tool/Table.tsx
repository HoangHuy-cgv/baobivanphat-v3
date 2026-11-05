import type { CSSProperties, RefObject } from "react";

import type { PartnerRow } from "../../model/partner.ts";
import type { PrintToolRow } from "../../model/print-tool.ts";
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
    <div
      className="catalog-table-wrap"
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as CSSProperties}
    >
      <table className="catalog-table" data-testid="print-tool-list">
        <thead>
          <tr>
            <th style={{ width: "56px", textAlign: "center" }}>STT</th>
            <th style={{ width: "140px" }}>{TERM.print_tool_code}</th>
            <th>{LABEL.product}</th>
            <th>{LABEL.customer}</th>
            <th style={{ width: "160px" }}>{TERM.print_tool_location}</th>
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
            printTools.map((tool, index) => {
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
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
