import { createPortal } from "react-dom";
import { labelFor } from "../../../labels/index.ts";
import { SmartDate } from "../../platform/public.ts";
import { formatNumber } from "./format.ts";
import type { PrintJobLineView, PrintJobView } from "./types.ts";

function unitOf(line: PrintJobLineView): string {
  return labelFor("product_group_unit", line.unit === "kg" ? "single_film_pouch" : "tui_ngcs");
}

export function SilkJobSlip({ job }: { job: PrintJobView }) {
  return createPortal(
    <div className="silk-slip" data-testid="silk-slip">
      <div className="silk-slip__company">BAO BÌ VẠN PHÁT</div>
      <div className="silk-slip__title">PHIẾU GIAO HÀNG GIA CÔNG</div>

      <div className="silk-slip__meta">
        <div>
          <span className="silk-slip__label">{labelFor("entity", "print_job")}</span>
          {job.code}
        </div>
        <div>
          <span className="silk-slip__label">{labelFor("field", "date")}</span>
          <SmartDate at={job.sentAt ?? job.createdAt} />
        </div>
      </div>

      <div className="silk-slip__shop">
        <span className="silk-slip__label">{labelFor("entity", "supplier")}</span>
        {job.supplier.name}
      </div>

      <table className="silk-slip__table">
        <thead>
          <tr>
            <th scope="col">{labelFor("entity", "sales_order")}</th>
            <th scope="col">{labelFor("entity", "customer")}</th>
            <th scope="col">{labelFor("entity", "product")}</th>
            <th scope="col">{labelFor("field", "unit")}</th>
            <th scope="col" className="num">{labelFor("field", "quantity")}</th>
          </tr>
        </thead>
        <tbody>
          {job.lines.map((line) => (
            <tr key={line.id} data-testid={`silk-slip-row-${line.id}`}>
              <td>{line.salesOrderCode}</td>
              <td>{line.customer?.name ?? ""}</td>
              <td>
                {line.name}
                {line.materialSpec === null ? null : <span className="silk-slip__spec">{line.materialSpec}</span>}
              </td>
              <td>{unitOf(line)}</td>
              <td className="num">{formatNumber(line.sent)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="silk-slip__signatures">
        <div className="silk-slip__signature">
          <div>Người giao hàng</div>
          <div className="silk-slip__signature-line" />
        </div>
        <div className="silk-slip__signature">
          <div>{labelFor("entity", "supplier")}</div>
          <div className="silk-slip__signature-line" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
