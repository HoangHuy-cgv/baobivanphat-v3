import { useState } from "react";
import { Form } from "react-router";

import { settlementTotal, type OrderView } from "../model/order.ts";

function digits(value: string): number {
  const parsed = Number(value.replace(/\D/g, ""));
  return Number.isInteger(parsed) ? parsed : 0;
}

export function OrderLockSection({ order }: { order: OrderView }) {
  const [qty, setQty] = useState<Record<string, number>>(() =>
    Object.fromEntries(order.lines.map((line) => [line.id, line.locked ?? line.quantity])),
  );
  const preview = settlementTotal(
    order.lines.map((line) => ({
      quantity: qty[line.id] ?? line.quantity,
      unitPrice: line.unitPrice ?? 0,
    })),
    order.toolAmount,
  );
  return (
    <section className="drawer-section" data-testid="sales-section-lock">
      <h4 className="drawer-section__title">Chốt số lượng thanh toán</h4>
      {order.lines.map((line) => (
        <div key={line.id}>
          {line.locked !== null && (
            <p className="sales-hint" data-testid={`sales-locked-${line.id}`}>
              {line.productName}: đã chốt {line.locked.toLocaleString("vi-VN")}
            </p>
          )}
          <Form
            method="post"
            className="sales-inline-form"
            data-testid={`sales-lock-form-${line.id}`}
          >
            <input type="hidden" name="id" value={line.id} />
            <input type="hidden" name="intent" value="lock" />
            <span className="sales-hint">{line.productName}</span>
            <input
              name="quantity"
              inputMode="numeric"
              aria-label="Số chốt"
              data-testid="sales-lock-value"
              className="field__input"
              value={String(qty[line.id] ?? 0)}
              onChange={(event) =>
                setQty((current) => ({ ...current, [line.id]: digits(event.target.value) }))
              }
            />
            <button type="submit" data-testid="sales-lock-submit" className="button button--primary">
              {line.locked !== null ? "Cập nhật số chốt" : "Chốt số lượng"}
            </button>
          </Form>
        </div>
      ))}
      <dl className="property-list">
        <div className="property-item">
          <dt>Tổng hiện tại</dt>
          <dd data-testid="sales-lock-current">{order.orderTotal.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="property-item">
          <dt>Tổng quyết toán dự kiến</dt>
          <dd data-testid="sales-lock-preview">{preview.toLocaleString("vi-VN")}</dd>
        </div>
        <div className="property-item">
          <dt>Còn phải thu sau khóa</dt>
          <dd data-testid="sales-lock-receivable">
            {Math.max(0, preview - order.orderPaid).toLocaleString("vi-VN")}
          </dd>
        </div>
      </dl>
    </section>
  );
}
