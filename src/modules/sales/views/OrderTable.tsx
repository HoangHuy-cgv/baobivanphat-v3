import type { RefObject } from "react";

import type { OrderView } from "../model/order.ts";

export const STATE_LABEL: Record<OrderView["state"], string> = {
  draft: "Báo giá nháp",
  sale: "Đã chốt",
  cancel: "Đã hủy",
};

export function SalesTable({
  orders,
  total,
  start,
  wrapRef,
  padY,
  onSelect,
}: {
  orders: OrderView[];
  total: number;
  start: number;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onSelect: (order: OrderView) => void;
}) {
  return (
    <div
      className="sales-table-wrap"
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as React.CSSProperties}
    >
      <table className="sales-table" data-testid="sales-list">
        <thead>
          <tr>
            <th style={{ width: "56px", textAlign: "center" }}>STT</th>
            <th>Khách hàng</th>
            <th>Nhãn hàng</th>
            <th>Trạng thái</th>
            <th style={{ textAlign: "right" }}>Tổng cần thanh toán</th>
            <th style={{ textAlign: "right" }}>Còn phải thu</th>
          </tr>
        </thead>
        <tbody>
          {total === 0 ? (
            <tr>
              <td colSpan={6} className="sales-table__empty">
                Không có dữ liệu phù hợp
              </td>
            </tr>
          ) : (
            orders.map((order, index) => (
              <tr
                key={order.id}
                className="sales-table__row"
                data-testid="sales-row"
                data-order-code={order.code}
                data-order-id={order.id}
                data-order-state={order.state}
                onClick={() => onSelect(order)}
              >
                <td style={{ textAlign: "center", color: "var(--text-muted)" }}>
                  {start + index + 1}
                </td>
                <td>
                  <span className="sales-table__name">{order.customer.name}</span>
                </td>
                <td>{order.brand ?? "—"}</td>
                <td>
                  <span data-testid="sales-row-state">{STATE_LABEL[order.state]}</span>
                </td>
                <td style={{ textAlign: "right" }} data-testid="sales-row-total">
                  {order.amountToCollect.toLocaleString("vi-VN")}
                </td>
                <td style={{ textAlign: "right" }} data-testid="sales-row-receivable">
                  {order.orderReceivable.toLocaleString("vi-VN")}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
