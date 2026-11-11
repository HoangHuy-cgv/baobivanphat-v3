import { Form } from "react-router";

import type { OrderView } from "../model/order.ts";
import { canEditOrder } from "./frame.ts";

function HiddenId({ id }: { id: string }) {
  return <input type="hidden" name="id" value={id} />;
}

export function OrderActions({
  order,
  actions,
  onEdit,
}: {
  order: OrderView;
  actions: readonly string[];
  onEdit: () => void;
}) {
  const canCancelDraft = actions.includes("cancel_or_close_draft");
  const canCancelOrder = actions.includes("cancel_confirmed_order");
  const canDraft = actions.includes("create_or_edit_draft");
  const canEdit = canEditOrder(order, actions);
  return (
    <div className="drawer-footer drawer-footer--between" data-testid="sales-actions">
      <div className="drawer-footer__actions">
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
      <div className="drawer-footer__actions">
        {canEdit && (
          <button type="button" data-testid="sales-edit" className="button button--ghost" onClick={onEdit}>
            Sửa
          </button>
        )}
        {order.state === "draft" && canDraft && (
          <Form method="post">
            <HiddenId id={order.id} />
            <input type="hidden" name="intent" value="confirm" />
            <button type="submit" data-testid="sales-confirm" className="button button--primary">Chốt đơn</button>
          </Form>
        )}
      </div>
    </div>
  );
}
