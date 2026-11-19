import { labelFor } from "../../../labels/index.ts";
import { formatMoney, formatNumber, formatSmartDate } from "./format.ts";
import type { PrintJobView, SilkQueueItem, SilkQueueOrderLine } from "./types.ts";

function jobTone(state: PrintJobView["state"]): "warning" | "success" | "danger" | "muted" | "primary" {
  switch (state) {
    case "job_draft":
      return "muted";
    case "sent":
      return "primary";
    case "partial":
      return "warning";
    case "closed":
      return "success";
    case "cancel":
      return "danger";
    default:
      return "muted";
  }
}

export function SilkPurchaseTab({
  items,
  query,
  selectedLineIds,
  onToggleLine,
  onSelectJob,
}: {
  items: SilkQueueItem[];
  query: string;
  selectedLineIds: Set<string>;
  onToggleLine: (line: SilkQueueOrderLine) => void;
  onSelectJob: (jobId: string) => void;
}) {
  const normalized = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (!normalized) return true;
    if (item.kind === "order_line") {
      const matchCustomer = item.salesOrder.customer.name.toLowerCase().includes(normalized);
      const matchProduct = item.productName.toLowerCase().includes(normalized);
      return matchCustomer || matchProduct;
    }
    const matchSupplier = item.printJob.supplier.name.toLowerCase().includes(normalized);
    const matchLines = item.printJob.lines.some((l) => l.name.toLowerCase().includes(normalized));
    return matchSupplier || matchLines;
  });

  return (
    <section className="catalog-section">
      <div className="catalog-table-wrap table-wrap--scroll">
        <table className="catalog-table" data-testid="silk-purchase-table">
        <thead>
          <tr>
            <th className="center" style={{ width: 44 }}>
              <span className="sr-only">Chọn</span>
            </th>
            <th>{labelFor("field", "date")}</th>
            <th>{labelFor("entity", "customer")}</th>
            <th>{labelFor("entity", "product")}</th>
            <th className="num">{labelFor("field", "quantity")}</th>
            <th className="num">{labelFor("field", "unit_price")}</th>
            <th className="num">{labelFor("money", "line_amount")}</th>
            <th className="center">{labelFor("field", "status")}</th>
          </tr>
        </thead>
        <tbody>
          {filtered.length === 0 ? (
            <tr>
              <td colSpan={8} className="catalog-table__empty">
                Chưa có đơn gia công in lụa
              </td>
            </tr>
          ) : (
            filtered.map((item) => {
              if (item.kind === "order_line") {
                const isSelected = selectedLineIds.has(item.salesOrderLineId);
                return (
                  <tr
                    key={`silk-line-${item.salesOrderLineId}`}
                    className="catalog-table__row"
                    data-testid={`silk-line-row-${item.salesOrderLineId}`}
                    onClick={() => onToggleLine(item)}
                  >
                    <td className="center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleLine(item)}
                        aria-label={`Chọn ${item.productName}`}
                      />
                    </td>
                    <td>{formatSmartDate(item.createdAt)}</td>
                    <td>{item.salesOrder.customer.name}</td>
                    <td>{item.productName}</td>
                    <td className="num">
                      {formatNumber(item.quantity)} {labelFor("unit", item.unit)}
                    </td>
                    <td className="num">
                      {item.unitPrice !== null ? formatMoney(item.unitPrice) : "—"}
                    </td>
                    <td className="num">
                      {item.lineAmount !== null ? formatMoney(item.lineAmount) : "—"}
                    </td>
                    <td className="center">
                      <span className="status-pill status-pill--warning">{labelFor("print_job_state", "pending_send")}</span>
                    </td>
                  </tr>
                );
              }

              const job = item.printJob;
              const totalSent = job.lines.reduce((acc, l) => acc + l.sent, 0);
              const totalReturned = job.lines.reduce((acc, l) => acc + l.returned, 0);
              const customerName = job.lines[0]?.customer?.name ?? job.supplier.name;
              const unit = job.lines[0]?.unit ?? "piece";

              return (
                <tr
                  key={`silk-job-${job.id}`}
                  className="catalog-table__row"
                  data-testid={`silk-job-row-${job.id}`}
                  onClick={() => onSelectJob(job.id)}
                >
                  <td className="center">—</td>
                  <td>{formatSmartDate(job.createdAt)}</td>
                  <td>{customerName}</td>
                  <td>{job.lines.map((l) => l.name).join(", ")}</td>
                  <td className="num">
                    <div>
                      {formatNumber(totalSent)} {labelFor("unit", unit)}
                    </div>
                    {totalReturned > 0 ? (
                      <div className="inline-progress">
                        <div className="inline-progress__bar">
                          <div
                            className={`inline-progress__fill${totalReturned >= totalSent ? " inline-progress__fill--complete" : ""}`}
                            style={{
                              width: `${Math.min(100, Math.round((totalReturned / Math.max(1, totalSent)) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : null}
                  </td>
                  <td className="num">
                    {job.lines[0]?.unitPrice !== null && job.lines[0]?.unitPrice !== undefined
                      ? formatMoney(job.lines[0].unitPrice)
                      : "—"}
                  </td>
                  <td className="num">{formatMoney(job.amount)}</td>
                  <td className="center">
                    <span className={`status-pill status-pill--${jobTone(job.state)}`}>
                      {labelFor("print_job_state", job.state)}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  </section>
  );
}
