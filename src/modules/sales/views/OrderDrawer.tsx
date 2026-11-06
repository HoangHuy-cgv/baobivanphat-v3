import { Form } from "react-router";

import { ChangeLog, type ChangeRecord } from "../../platform/public.ts";
import type { OrderLineView, OrderView } from "../model/order.ts";
import {
  GROUP_LABEL,
  PAYMENT_LABEL,
  PRINT_TYPE_LABEL,
  ROUTE_LABEL,
  STATE_LABEL,
} from "./labels.ts";
import { OrderLockSection } from "./OrderLockSection.tsx";

function dateOf(value: string | null): string {
  if (value === null || value === "") return "—";
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return value;
  return at.toLocaleDateString("vi-VN");
}

function collectionOf(order: OrderView): string {
  if (order.missingPrice) return "Chưa có giá";
  if (order.orderReceivable <= 0) return "Đã thu đủ";
  return "Còn phải thu";
}

function moneyOf(value: number): string {
  return `${value.toLocaleString("vi-VN")} đ`;
}

function LineCard({ line }: { line: OrderLineView }) {
  return (
    <article className="sales-line" data-testid="sales-ledger-row" data-line-id={line.id}>
      <div className="sales-line__head">
        <span className="property-item__name">{line.productName}</span>
        {line.productCode === "" ? null : <code className="code">{line.productCode}</code>}
      </div>
      <div className="sales-line__tags">
        <span>{GROUP_LABEL[line.productGroup]}</span>
        {line.route === null ? null : <span>Tuyến hàng {ROUTE_LABEL[line.route]}</span>}
        <span>{PRINT_TYPE_LABEL[line.printType]}</span>
        <span data-testid="sales-line-delivery">Ngày giao {dateOf(line.deliveryDate)}</span>
        <span data-testid="sales-line-price">
          Đơn giá {line.unitPrice === null ? "chưa có giá" : moneyOf(line.unitPrice)}
        </span>
      </div>
      <dl className="sales-facts">
        <div className="sales-facts__item">
          <dt>Đặt</dt>
          <dd data-testid="ledger-ordered">{line.ledger.ordered.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="sales-facts__item">
          <dt>Nhận</dt>
          <dd data-testid="ledger-received">{line.ledger.received.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="sales-facts__item">
          <dt>Sản xuất</dt>
          <dd data-testid="ledger-produced">{line.ledger.produced.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="sales-facts__item">
          <dt>Giao</dt>
          <dd data-testid="ledger-delivered">{line.ledger.delivered.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="sales-facts__item">
          <dt>Chốt</dt>
          <dd data-testid="ledger-locked">
            {line.ledger.locked === null ? "—" : line.ledger.locked.toLocaleString("vi-VN")}
          </dd>
        </div>
        <div className="sales-facts__item">
          <dt>Còn lại</dt>
          <dd data-testid="ledger-remaining">{line.ledger.remaining.toLocaleString("vi-VN")}</dd>
        </div>
      </dl>
    </article>
  );
}

function PriceForm({ order }: { order: OrderView }) {
  return (
    <Form method="post" className="sales-inline-form" data-testid="sales-price-form">
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="intent" value="price" />
      <select name="lineId" aria-label="Dòng hàng" data-testid="sales-price-line" className="field__input">
        {order.lines
          .filter((line) => line.unitPrice === null)
          .map((line) => (
            <option key={line.id} value={line.id}>
              {line.productName}
            </option>
          ))}
      </select>
      <input name="unitPrice" inputMode="numeric" placeholder="Đơn giá" aria-label="Đơn giá" data-testid="sales-price-value" className="field__input" />
      <button type="submit" data-testid="sales-price-submit" className="button button--primary">Nhập giá</button>
    </Form>
  );
}

export function OrderDetail({
  order,
  actions,
  history,
}: {
  order: OrderView;
  actions: string[];
  history: ChangeRecord[] | undefined;
}) {
  const canPrice = actions.includes("enter_or_approve_draft_price");
  const canLock = actions.includes("record_quantity_lock");
  const priceOpen =
    order.state === "draft" && canPrice && order.lines.some((line) => line.unitPrice === null);
  const lockOpen = order.state === "sale" && canLock && !order.missingPrice;
  return (
    <div className="drawer-view__body" data-testid="sales-drawer" data-order-code={order.code}>
      <section className="drawer-section" data-testid="sales-section-head">
        <h4 className="drawer-section__title">Đơn hàng</h4>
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
        </dl>
      </section>
      <section className="drawer-section" data-testid="sales-section-meta">
        <h4 className="drawer-section__title">Thông tin chung</h4>
        <div className="sales-meta">
          <div className="sales-meta__item">
            <span>Ngày tạo</span>
            <span data-testid="sales-detail-created">{dateOf(order.createdAt)}</span>
          </div>
          <div className="sales-meta__item">
            <span>Điều khoản</span>
            <span data-testid="sales-detail-payment">{PAYMENT_LABEL[order.paymentMode]}</span>
          </div>
          <div className="sales-meta__item">
            <span>VAT</span>
            <span>{order.vatRate} %</span>
          </div>
          <div className="sales-meta__item">
            <span>Thu tiền</span>
            <span data-testid="sales-detail-collection">{collectionOf(order)}</span>
          </div>
        </div>
      </section>
      <section className="drawer-section" data-testid="sales-section-money">
        <h4 className="drawer-section__title">Thanh toán</h4>
        <dl className="property-list">
          <div className="property-item">
            <dt>Tổng cần thanh toán</dt>
            <dd data-testid="sales-detail-collect">
              {order.missingPrice ? "Chưa có giá" : order.amountToCollect.toLocaleString("vi-VN")}
            </dd>
          </div>
          <div className="property-item">
            <dt>Đã thu</dt>
            <dd data-testid="sales-detail-paid">{order.orderPaid.toLocaleString("vi-VN")}</dd>
          </div>
          <div className="property-item">
            <dt>Còn phải thu</dt>
            <dd data-testid="sales-detail-receivable">{order.orderReceivable.toLocaleString("vi-VN")}</dd>
          </div>
        </dl>
        {priceOpen ? <PriceForm order={order} /> : null}
      </section>
      <section className="drawer-section" data-testid="sales-section-lines">
        <h4 className="drawer-section__title">Sản phẩm</h4>
        {order.lines.map((line) => (
          <LineCard key={line.id} line={line} />
        ))}
      </section>
      <section className="drawer-section" data-testid="sales-section-tool">
        <h4 className="drawer-section__title">Trục in</h4>
        <dl className="property-list">
          <div className="property-item">
            <dt>Số trục</dt>
            <dd data-testid="sales-detail-tool-qty">{order.tool.cylinderQuantity.toLocaleString("vi-VN")}</dd>
          </div>
          <div className="property-item">
            <dt>Đơn giá trục</dt>
            <dd data-testid="sales-detail-tool-price">{moneyOf(order.tool.cylinderUnitPrice)}</dd>
          </div>
          <div className="property-item">
            <dt>Khuôn in</dt>
            <dd data-testid="sales-detail-plate-fee">{moneyOf(order.tool.plateFee)}</dd>
          </div>
          <div className="property-item">
            <dt>Tổng phí trục</dt>
            <dd data-testid="sales-detail-tool-total">{moneyOf(order.toolAmount)}</dd>
          </div>
        </dl>
      </section>
      {lockOpen ? <OrderLockSection key={order.id} order={order} /> : null}
      <section className="drawer-section" data-testid="sales-section-design">
        <h4 className="drawer-section__title">Tệp thiết kế</h4>
        <p className="sales-hint" data-testid="sales-detail-design">
          {order.designFileKey ?? "Chưa đính kèm"}
        </p>
        {order.state !== "cancel" ? (
          <Form method="post" className="sales-inline-form" data-testid="sales-design-form">
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="intent" value="design" />
            <input name="key" placeholder="Mã tệp thiết kế" aria-label="Tệp thiết kế" data-testid="sales-design-key" className="field__input" />
            <button type="submit" data-testid="sales-design-submit" className="button button--primary">Đính kèm</button>
          </Form>
        ) : null}
      </section>
      <section className="drawer-section" data-testid="sales-section-history">
        <h4 className="drawer-section__title">Lịch sử</h4>
        {history === undefined || history.length === 0 ? (
          <p className="sales-hint">Chưa có thay đổi</p>
        ) : (
          <ChangeLog history={history} />
        )}
      </section>
    </div>
  );
}
