import type { OrderView } from "../model/order.ts";
import { STATE_LABEL } from "./labels.ts";

function LedgerCell({ value, testId }: { value: number | null; testId: string }) {
  return <td style={{ textAlign: "right" }} data-testid={testId}>{value === null ? "—" : value.toLocaleString("vi-VN")}</td>;
}

export function OrderDetail({ order }: { order: OrderView }) {
  return (
    <div className="drawer-view__body" data-testid="sales-drawer" data-order-code={order.code}>
      <dl className="property-list">
        <div className="property-item">
          <dt>Mã đơn</dt>
          <dd data-testid="sales-detail-code">
            <code className="code">{order.code}</code>
          </dd>
        </div>
        <div className="property-item">
          <dt>Khách hàng</dt>
          <dd className="property-item__name">{order.customer.name}</dd>
        </div>
        <div className="property-item">
          <dt>Nhân viên phụ trách</dt>
          <dd>{order.salesperson ?? "—"}</dd>
        </div>
        <div className="property-item">
          <dt>Nhãn hàng</dt>
          <dd>{order.brand ?? "—"}</dd>
        </div>
        <div className="property-item">
          <dt>Trạng thái</dt>
          <dd data-testid="sales-detail-state">{STATE_LABEL[order.state]}</dd>
        </div>
        <div className="property-item">
          <dt>Hình thức trả</dt>
          <dd>{order.paymentMode === "prepaid" ? "Trả trước" : "Trả sau"}</dd>
        </div>
        <div className="property-item">
          <dt>VAT</dt>
          <dd>{order.vatRate} %</dd>
        </div>
        <div className="property-item">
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
      <dl className="property-list">
        <div className="property-item">
          <dt>Tổng cần thanh toán</dt>
          <dd data-testid="sales-detail-collect">{order.amountToCollect.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="property-item">
          <dt>Đã thu</dt>
          <dd>{order.orderPaid.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="property-item">
          <dt>Còn phải thu</dt>
          <dd data-testid="sales-detail-receivable">{order.orderReceivable.toLocaleString("vi-VN")}</dd>
        </div>
      </dl>
    </div>
  );
}
