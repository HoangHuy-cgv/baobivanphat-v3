import { labelFor } from "../../../labels/index.ts";
import { SmartDate } from "../../platform/public.ts";
import { formatMoney, formatNumber } from "./format.ts";
import type { PurchaseOrderView, StockUnitFilter } from "./types.ts";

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

export function StockPurchaseTab({
  orders,
  query,
  unitFilter,
  onSelectOrder,
}: {
  orders: PurchaseOrderView[];
  query: string;
  unitFilter: StockUnitFilter;
  onSelectOrder: (orderId: string) => void;
}) {
  const normalized = query.trim().toLowerCase();

  const filteredByUnit = orders.filter((order) => {
    if (unitFilter === "van_phat") return order.unit === "van_phat";
    if (unitFilter === "may_thoi") return order.unit === "blowing_machine";
    return true;
  });

  const filtered = filteredByUnit.filter((order) => {
    if (!normalized) return true;
    const matchSupplier = order.supplier.name.toLowerCase().includes(normalized);
    const matchLines = order.lines.some((l) => l.name.toLowerCase().includes(normalized));
    return matchSupplier || matchLines;
  });

  return (
    <section className="catalog-section">
      <div className="catalog-table-wrap table-wrap--scroll">
        <table className="catalog-table" data-testid="stock-purchase-table">
        <thead>
          <tr>
            <th>{labelFor("field", "date")}</th>
            <th>{labelFor("entity", "material")}</th>
            <th className="num">{labelFor("field", "quantity")}</th>
            <th>{labelFor("entity", "supplier")}</th>
            <th className="num">{labelFor("field", "amount")}</th>
            <th className="center">{labelFor("accounting_unit", "unit")}</th>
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
            filtered.map((order) => {
              const totalOrdered = order.lines.reduce((acc, l) => acc + l.quantity, 0);
              const totalNetReceived = order.lines.reduce((acc, l) => acc + l.netReceived, 0);
              const ratio = totalOrdered > 0 ? Math.min(100, Math.round((totalNetReceived / totalOrdered) * 100)) : 0;
              const unit = order.lines[0]?.unit ?? "kg";

              return (
                <tr
                  key={`stock-order-${order.id}`}
                  className="catalog-table__row"
                  data-testid={`stock-order-row-${order.id}`}
                  onClick={() => onSelectOrder(order.id)}
                >
                  <td><SmartDate at={order.createdAt} /></td>
                  <td>{order.lines.map((l) => l.name).join(", ")}</td>
                  <td className="num">
                    <div>
                      {formatNumber(totalOrdered)} {labelFor("unit", unit as never)}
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
                    {order.unit === "blowing_machine"
                      ? labelFor("accounting_unit", "blowing_machine")
                      : labelFor("accounting_unit", "van_phat")}
                  </td>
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
