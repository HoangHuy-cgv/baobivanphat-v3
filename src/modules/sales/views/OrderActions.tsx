import { useState } from "react";
import { Form } from "react-router";

import type { OrderView } from "../model/order.ts";
import { labelFor } from "../../../labels/index.ts";
import { viewActions } from "./frame.ts";

export function OrderActions({
  order,
  actions,
  pending,
  confirmPending,
  onEdit,
  onToolCharge,
}: {
  order: OrderView;
  actions: readonly string[];
  pending: boolean;
  confirmPending: boolean;
  onEdit: () => void;
  onToolCharge: () => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [cancellingDraft, setCancellingDraft] = useState(false);
  const [draftActionOrder, setDraftActionOrder] = useState(order.id);
  if (order.id !== draftActionOrder) {
    setDraftActionOrder(order.id);
    setCancellingDraft(false);
  }
  const [reason, setReason] = useState("");
  const can = viewActions(order, actions);
  const hasLeft = can.cancelDraft || can.cancelConfirmed;
  const hasRight = can.edit || can.confirm || can.toolCharge;
  if (!hasLeft && !hasRight) return null;

  return (
    <div className="drawer-footer drawer-footer--between">
      <div>
        {can.cancelDraft && !cancellingDraft ? (
          <button
            type="button"
            data-testid="sales-cancel-draft"
            className="button button--danger"
            onClick={() => setCancellingDraft(true)}
            disabled={pending}
          >
            Hủy đơn
          </button>
        ) : null}

        {can.cancelDraft && cancellingDraft ? (
          <Form method="post" className="sales-inline-form">
            <input type="hidden" name="intent" value="cancel-draft" />
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="orderId" value={order.id} />
            <span className="sales-hint">Xác nhận hủy đơn nháp?</span>
            <button
              type="submit"
              data-testid="sales-cancel-draft-confirm"
              className="button button--danger"
              disabled={pending}
            >
              Xác nhận hủy
            </button>
            <button
              type="button"
              data-testid="sales-cancel-draft-abort"
              className="button button--ghost"
              onClick={() => setCancellingDraft(false)}
              disabled={pending}
            >
              Giữ lại
            </button>
          </Form>
        ) : null}

        {can.cancelConfirmed && !cancelling ? (
          <button
            type="button"
            data-testid="sales-cancel-start"
            className="button button--danger"
            onClick={() => setCancelling(true)}
            disabled={pending}
          >
            Hủy đơn
          </button>
        ) : null}

        {can.cancelConfirmed && cancelling ? (
          <Form method="post" className="sales-inline-form">
            <input type="hidden" name="intent" value="cancel" />
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="orderId" value={order.id} />
            <input
              type="text"
              name="reason"
              aria-label="Lý do hủy đơn"
              placeholder="Lý do hủy đơn"
              className="field__input"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <button
              type="submit"
              data-testid="sales-cancel-confirm"
              className="button button--danger"
              disabled={pending}
            >
              Xác nhận hủy
            </button>
            <button
              type="button"
              className="button button--ghost"
              onClick={() => {
                setCancelling(false);
                setReason("");
              }}
              disabled={pending}
            >
              {labelFor("action", "cancel")}
            </button>
          </Form>
        ) : null}
      </div>

      {hasRight ? (
        <div className="drawer-footer__actions">
          {can.toolCharge ? (
            <button
              type="button"
              data-testid="sales-tool-charge-open"
              className="button"
              onClick={onToolCharge}
              disabled={pending}
            >
              Tạo phí trục
            </button>
          ) : null}
          {can.edit ? (
            <button
              type="button"
              data-testid="sales-edit-start"
              className={can.confirm ? "button button--secondary" : "button button--primary"}
              onClick={onEdit}
              disabled={pending}
            >
              Sửa
            </button>
          ) : null}
          {can.confirm ? (
            <Form method="post">
              <input type="hidden" name="intent" value="confirm" />
              <input type="hidden" name="id" value={order.id} />
              <input type="hidden" name="orderId" value={order.id} />
              <button
                type="submit"
                data-testid="sales-confirm"
                className="button button--primary"
                disabled={pending}
                aria-busy={confirmPending}
              >
                {confirmPending ? "Đang chốt…" : "Chốt đơn"}
              </button>
            </Form>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
