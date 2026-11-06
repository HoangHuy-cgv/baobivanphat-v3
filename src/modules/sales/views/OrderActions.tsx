import { Form } from "react-router";

import type { OrderView } from "../model/order.ts";

function HiddenId({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />;
}

function lockStatus(order: OrderView): string {
  const locked = order.lines.filter((line) => line.locked !== null).length;
  if (order.lines.length === 0 || locked === 0) return "Chưa khóa số lượng";
  if (locked < order.lines.length) return `Đã khóa ${locked}/${order.lines.length} dòng`;
  return "Đã khóa số lượng";
}

export function OrderActions({ order, actions }: { order: OrderView; actions: string[] }) {
  const canCancelDraft = actions.includes("cancel_or_close_draft");
  const canCancelOrder = actions.includes("cancel_confirmed_order");
  const canDraft = actions.includes("create_or_edit_draft");
  return (
    <div className="drawer-footer drawer-footer--between" data-testid="sales-actions">
      <span className="sales-hint" data-testid="sales-lock-status">{lockStatus(order)}</span>
      <div className="drawer-footer__actions">
        {order.state === "draft" && canDraft && (
          <>
            <Form method="post">
              <HiddenId id={order.id} />
              <input type="hidden" name="intent" value="send" />
              <button type="submit" data-testid="sales-send" className="button button--primary">Gửi báo giá</button>
            </Form>
            <Form method="post">
              <HiddenId id={order.id} />
              <input type="hidden" name="intent" value="confirm" />
              <button type="submit" data-testid="sales-confirm" className="button button--primary">Chốt đơn</button>
            </Form>
          </>
        )}
        {order.state === "draft" && canCancelDraft && (
          <Form method="post">
            <HiddenId id={order.id} />
            <input type="hidden" name="intent" value="cancel-draft" />
            <button type="submit" data-testid="sales-cancel-draft" className="button button--danger">Hủy nháp</button>
          </Form>
        )}
        {order.state === "sale" && canCancelOrder && (
          <Form method="post">
            <HiddenId id={order.id} />
            <input type="hidden" name="intent" value="cancel" />
            <button type="submit" data-testid="sales-cancel" className="button button--danger">Hủy đơn</button>
          </Form>
        )}
      </div>
    </div>
  );
}
