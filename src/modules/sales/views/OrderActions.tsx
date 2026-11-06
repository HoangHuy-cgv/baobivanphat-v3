import { Form } from "react-router";

import type { OrderView } from "../model/order.ts";

function HiddenId({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />;
}

export function OrderActions({ order, actions }: { order: OrderView; actions: string[] }) {
  const canPrice = actions.includes("enter_or_approve_draft_price");
  const canLock = actions.includes("record_quantity_lock");
  const canCancelDraft = actions.includes("cancel_or_close_draft");
  const canCancelOrder = actions.includes("cancel_confirmed_order");
  const canDraft = actions.includes("create_or_edit_draft");
  return (
    <div className="sales-drawer-footer" data-testid="sales-actions">
      {order.state === "draft" && canDraft && (
        <>
          <Form method="post">
            <HiddenId id={order.id} />
            <input type="hidden" name="intent" value="send" />
            <button type="submit" data-testid="sales-send">Gửi báo giá</button>
          </Form>
          <Form method="post">
            <HiddenId id={order.id} />
            <input type="hidden" name="intent" value="confirm" />
            <button type="submit" data-testid="sales-confirm">Chốt đơn</button>
          </Form>
        </>
      )}
      {order.state === "draft" && canPrice && order.lines.some((line) => line.unitPrice === null) && (
        <Form method="post" className="sales-inline-form" data-testid="sales-price-form">
          <HiddenId id={order.id} />
          <input type="hidden" name="intent" value="price" />
          <select name="lineId" aria-label="Dòng hàng" data-testid="sales-price-line">
            {order.lines
              .filter((line) => line.unitPrice === null)
              .map((line) => (
                <option key={line.id} value={line.id}>
                  {line.productName}
                </option>
              ))}
          </select>
          <input name="unitPrice" inputMode="numeric" placeholder="Đơn giá" aria-label="Đơn giá" data-testid="sales-price-value" />
          <button type="submit" data-testid="sales-price-submit">Nhập giá</button>
        </Form>
      )}
      {order.state === "draft" && canCancelDraft && (
        <Form method="post">
          <HiddenId id={order.id} />
          <input type="hidden" name="intent" value="cancel-draft" />
          <button type="submit" data-testid="sales-cancel-draft">Hủy nháp</button>
        </Form>
      )}
      {order.state === "sale" && canLock && (
        <>
          {order.lines
            .filter((line) => line.locked === null)
            .map((line) => (
              <Form
                key={line.id}
                method="post"
                className="sales-inline-form"
                data-testid={`sales-lock-form-${line.id}`}
              >
                <input type="hidden" name="id" value={line.id} />
                <input type="hidden" name="intent" value="lock" />
                <span className="sales-hint">{line.productName}</span>
                <input name="quantity" inputMode="numeric" placeholder="Số chốt" aria-label="Số chốt" data-testid="sales-lock-value" />
                <button type="submit" data-testid="sales-lock-submit">Khóa số lượng</button>
              </Form>
            ))}
        </>
      )}
      {order.state === "sale" && canCancelOrder && (
        <Form method="post">
          <HiddenId id={order.id} />
          <input type="hidden" name="intent" value="cancel" />
          <button type="submit" data-testid="sales-cancel">Hủy đơn</button>
        </Form>
      )}
      {order.state !== "cancel" && (
        <Form method="post" className="sales-inline-form" data-testid="sales-design-form">
          <HiddenId id={order.id} />
          <input type="hidden" name="intent" value="design" />
          <input name="key" placeholder="Mã tệp thiết kế" aria-label="Tệp thiết kế" data-testid="sales-design-key" />
          <button type="submit" data-testid="sales-design-submit">Đính kèm</button>
        </Form>
      )}
    </div>
  );
}
