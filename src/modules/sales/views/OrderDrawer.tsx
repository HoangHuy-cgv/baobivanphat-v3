import { useId, useRef, useCallback, type ReactNode } from "react";

import type { OrderView } from "../model/order.ts";
import { STATE_LABEL } from "./OrderTable.tsx";

function LedgerCell({ value, testId }: { value: number | null; testId: string }) {
  return <td style={{ textAlign: "right" }} data-testid={testId}>{value === null ? "—" : value.toLocaleString("vi-VN")}</td>;
}

export function SalesDrawer({
  isOpen,
  title,
  onClose,
  children,
}: {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;
  const openPanel = useCallback((node: HTMLDivElement | null) => {
    if (node === null) return;
    node.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (!isOpen) return null;

  return (
    <div className="sales-drawer-backdrop" onClick={onClose}>
      <div
        className="sales-drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={openPanel}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sales-drawer-header">
          <h3 className="sales-drawer-header__title" id={titleId}>
            {title}
          </h3>
          <button
            type="button"
            className="sales-drawer-header__close"
            onClick={onClose}
            aria-label="Đóng"
            title="Đóng (Esc)"
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <path
                d="M5 5l12 12M17 5L5 17"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function OrderDetail({ order }: { order: OrderView }) {
  return (
    <div className="sales-drawer-body" data-testid="sales-drawer" data-order-code={order.code}>
      <dl className="sales-facts">
        <div>
          <dt>Mã đơn</dt>
          <dd data-testid="sales-detail-code">{order.code}</dd>
        </div>
        <div>
          <dt>Khách hàng</dt>
          <dd>{order.customer.name}</dd>
        </div>
        <div>
          <dt>Nhãn hàng</dt>
          <dd>{order.brand ?? "—"}</dd>
        </div>
        <div>
          <dt>Trạng thái</dt>
          <dd data-testid="sales-detail-state">{STATE_LABEL[order.state]}</dd>
        </div>
        <div>
          <dt>Hình thức trả</dt>
          <dd>{order.paymentMode === "prepaid" ? "Trả trước" : "Trả sau"}</dd>
        </div>
        <div>
          <dt>VAT</dt>
          <dd>{order.vatRate} %</dd>
        </div>
        <div>
          <dt>Tệp thiết kế</dt>
          <dd>{order.designFileKey ?? "—"}</dd>
        </div>
      </dl>
      <table className="sales-ledger" data-testid="sales-ledger">
        <thead>
          <tr>
            <th>Hàng</th>
            <th style={{ textAlign: "right" }}>Đặt</th>
            <th style={{ textAlign: "right" }}>Nhận</th>
            <th style={{ textAlign: "right" }}>Sản xuất</th>
            <th style={{ textAlign: "right" }}>Giao</th>
            <th style={{ textAlign: "right" }}>Chốt</th>
            <th style={{ textAlign: "right" }}>Còn lại</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} data-testid="sales-ledger-row" data-line-id={line.id}>
              <td>
                {line.productName}
                <span className="sales-ledger__price">
                  {line.unitPrice === null ? "chưa có giá" : `${line.unitPrice.toLocaleString("vi-VN")} đ`}
                </span>
              </td>
              <LedgerCell value={line.ledger.ordered} testId="ledger-ordered" />
              <LedgerCell value={line.ledger.received} testId="ledger-received" />
              <LedgerCell value={line.ledger.produced} testId="ledger-produced" />
              <LedgerCell value={line.ledger.delivered} testId="ledger-delivered" />
              <LedgerCell value={line.ledger.locked} testId="ledger-locked" />
              <LedgerCell value={line.ledger.remaining} testId="ledger-remaining" />
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="sales-facts">
        <div>
          <dt>Tổng cần thanh toán</dt>
          <dd data-testid="sales-detail-collect">{order.amountToCollect.toLocaleString("vi-VN")}</dd>
        </div>
        <div>
          <dt>Đã thu</dt>
          <dd>{order.orderPaid.toLocaleString("vi-VN")}</dd>
        </div>
        <div>
          <dt>Còn phải thu</dt>
          <dd data-testid="sales-detail-receivable">{order.orderReceivable.toLocaleString("vi-VN")}</dd>
        </div>
      </dl>
    </div>
  );
}
