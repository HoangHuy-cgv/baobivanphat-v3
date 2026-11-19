import { labelFor } from "../../../labels/index.ts";
import { SmartDate } from "../../platform/public.ts";
import { formatMoney, formatNumber } from "./format.ts";
import type { OrderQueueItem, OrderQueueNeed, PurchaseOrderView } from "./types.ts";

function statusTone(state: PurchaseOrderView["state"]): "warning" | "success" | "danger" | "muted" {
  switch (state) {
    case "ordered":
    case "partial_receipt":
      return "warning";
    case "received":
      return "success";
    case "cancel":
      return "danger";
    default:
      return "muted";
  }
}

export function OrderPurchaseTab({
  items,
  query,
  onSelectOrder,
  onCreateFromNeed,
}: {
  items: OrderQueueItem[];
  query: string;
  onSelectOrder: (orderId: string) => void;
  onCreateFromNeed: (need: OrderQueueNeed) => void;
}) {
  const normalized = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (!normalized) return true;
    if (item.kind === "need") {
      const matchCustomer = item.salesOrder.customer.name.toLowerCase().includes(normalized);
      const matchLines = item.lines.some((l) => l.name.toLowerCase().includes(normalized));
      return matchCustomer || matchLines;
    }
    const matchSupplier = item.order.supplier.name.toLowerCase().includes(normalized);
    const matchCustomer = item.order.customer?.name.toLowerCase().includes(normalized) ?? false;
    const matchLines = item.order.lines.some((l) => l.name.toLowerCase().includes(normalized));
    return matchSupplier || matchCustomer || matchLines;
  });

  return (
    <section className="catalog-section">
      <div className="catalog-table-wrap table-wrap--scroll">
        <table className="catalog-table" data-testid="order-purchase-table">
          <thead>
            <tr>
              <th>{labelFor("field", "date")}</th>
              <th>{labelFor("entity", "customer")}</th>
              <th>{labelFor("entity", "product")}</th>
              <th className="num">{labelFor("field", "quantity")}</th>
              <th>{labelFor("entity", "supplier")}</th>
              <th className="num">{labelFor("field", "amount")}</th>
              <th className="center">{labelFor("field", "status")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="catalog-table__empty">
                  {labelFor("empty", "list")}
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                if (item.kind === "need") {
                  const totalQty = item.lines.reduce((acc, l) => acc + l.quantity, 0);
                  const unit = item.lines[0]?.unit ? ` ${labelFor("unit", item.lines[0].unit)}` : "";
                  return (
                    <tr
                      key={`need-${item.salesOrder.id}`}
                      className="catalog-table__row purchase-row--need"
                      data-testid={`need-row-${item.salesOrder.id}`}
                    >
                      <td><SmartDate at={item.createdAt} /></td>
                      <td>{item.salesOrder.customer.name}</td>
                      <td>{item.lines.map((l) => l.name).join(", ")}</td>
                      <td className="num">
                        {formatNumber(totalQty)}
                        {unit}
                      </td>
                      <td>—</td>
                      <td className="num">—</td>
                      <td className="center">
                        {item.blockedBy === "missing_route" ? (
                          <span className="status-pill status-pill--warning">
                            {labelFor("error", "missing_route")}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="button button--secondary purchase-btn-inline"
                            data-testid="need-create-po-btn"
                            onClick={() => onCreateFromNeed(item)}
                          >
                            {labelFor("action", "create_purchase_order")}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                }

                const order = item.order;
                const totalOrdered = order.lines.reduce((acc, l) => acc + l.quantity, 0);
                const totalNetReceived = order.lines.reduce((acc, l) => acc + l.netReceived, 0);
                const ratio = totalOrdered > 0 ? Math.min(100, Math.round((totalNetReceived / totalOrdered) * 100)) : 0;
                const unit = order.lines[0]?.unit ? ` ${labelFor("unit", order.lines[0].unit as never)}` : "";

                return (
                  <tr
                    key={`po-${order.id}`}
                    className="catalog-table__row"
                    data-testid={`po-row-${order.id}`}
                    onClick={() => onSelectOrder(order.id)}
                  >
                    <td><SmartDate at={order.createdAt} /></td>
                    <td>{order.customer?.name ?? "—"}</td>
                    <td>{order.lines.map((l) => l.name).join(", ")}</td>
                    <td className="num">
                      <div>
                        {formatNumber(totalOrdered)}
                        {unit}
                      </div>
                      <div className="inline-progress">
                        <div className="inline-progress__bar">
                          <div
                            className={`inline-progress__fill${ratio >= 100 ? " inline-progress__fill--complete" : ""}`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td>{order.supplier.name}</td>
                    <td className="num">{formatMoney(order.amount)}</td>
                    <td className="center">
                      <span className={`status-pill status-pill--${statusTone(order.state)}`}>
                        {labelFor("purchase_order_state", order.state)}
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
