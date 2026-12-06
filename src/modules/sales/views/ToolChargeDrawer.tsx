import { useState } from "react";
import { Form } from "react-router";

import { labelFor } from "../../../labels/index.ts";
import type { OrderView } from "../model/order.ts";
import type { ToolChargeView } from "../model/tool-charge.ts";
import { formatAmount } from "./frame.ts";
import { TOOL_CHARGE_STATE_LABEL } from "./labels.ts";
import type { OrderWorkspaceBody } from "./types.ts";

function chargeLabel(charge: ToolChargeView): string {
  return charge.printToolCode !== ""
    ? `${charge.printToolCode} · ${charge.printToolProduct}`
    : charge.printToolProduct;
}

export function ToolChargeDrawer({
  order,
  workspace,
  pending,
  open,
  onOpenChange,
}: {
  order: OrderView;
  workspace: OrderWorkspaceBody | null;
  pending: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  if (workspace === null) return null;
  const { permissions, printTools } = workspace;
  const charges = order.toolCharges;
  if (
    (!permissions.canCreateToolCharge && !permissions.canApproveToolCharge && charges.length === 0) ||
    (charges.length === 0 && !open)
  ) {
    return null;
  }

  return (
    <section className="sales-tool-charges" data-testid="tool-charge-panel">
      <div className="sales-tool-charges__head">
        <h3>{labelFor("entity", "sales_tool_charge")}</h3>
      </div>

      {open && permissions.canCreateToolCharge ? (
        <Form method="post" className="sales-inline-form" data-testid="tool-charge-create-form">
          <input type="hidden" name="intent" value="create-tool-charge" />
          <input type="hidden" name="id" value={order.id} />
          <input type="hidden" name="orderId" value={order.id} />
          <div className="unit-box">
            <input
              type="number"
              name="amount"
              min={1}
              step={1}
              required
              aria-label="Số tiền phí trục trước VAT"
              placeholder="Số tiền trước VAT"
              data-testid="tool-charge-amount"
              className="unit-box__input num"
            />
            <span className="unit-box__suffix">đ</span>
          </div>
          <select
            name="printToolId"
            required
            aria-label="Trục in"
            data-testid="tool-charge-print-tool"
            className="field__input"
          >
            {printTools.length === 0 ? <option value="">Chưa có trục in</option> : null}
            {printTools.map((tool) => (
              <option key={tool.id} value={tool.id}>
                {tool.code} · {tool.product}
              </option>
            ))}
          </select>
          <input
            type="text"
            name="note"
            aria-label="Lý do phát sinh trục"
            placeholder="Lý do phát sinh trục"
            data-testid="tool-charge-note"
            className="field__input"
          />
          <button
            type="submit"
            className="button button--primary"
            data-testid="tool-charge-create"
            disabled={pending || printTools.length === 0}
          >
            Tạo phí
          </button>
          <button
            type="button"
            className="button button--ghost"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            {labelFor("action", "close")}
          </button>
        </Form>
      ) : null}

      {charges.length === 0 ? (
        <p className="sales-hint">Chưa có phí trục phát sinh sau chốt đơn.</p>
      ) : (
        <ul className="sales-tool-charge-list">
          {charges.map((charge) => (
            <li
              key={charge.id}
              className="sales-tool-charge-row"
              data-testid={`tool-charge-row-${charge.code}`}
            >
              <div className="sales-tool-charge-row__main">
                <strong>{charge.code}</strong>
                <span>{chargeLabel(charge)}</span>
                <span className="num">{formatAmount(charge.amount)}</span>
                <span className={`order-pill order-pill--tool-charge-${charge.state}`}>
                  {TOOL_CHARGE_STATE_LABEL[charge.state]}
                </span>
                {charge.note ? <span className="sales-hint">{charge.note}</span> : null}
              </div>
              <div className="sales-tool-charge-row__actions">
                {charge.state === "draft" &&
                permissions.canApproveToolCharge &&
                charge.createdBy !== permissions.employeeId ? (
                  <Form method="post">
                    <input type="hidden" name="intent" value="approve-tool-charge" />
                    <input type="hidden" name="id" value={charge.id} />
                    <input type="hidden" name="orderId" value={order.id} />
                    <button
                      type="submit"
                      className="button button--primary"
                      data-testid={`tool-charge-approve-${charge.code}`}
                      disabled={pending}
                    >
                      Duyệt
                    </button>
                  </Form>
                ) : null}
                {charge.state === "draft" && permissions.canCreateToolCharge ? (
                  cancellingId === charge.id ? (
                    <Form method="post" className="sales-inline-form">
                      <input type="hidden" name="intent" value="cancel-tool-charge" />
                      <input type="hidden" name="id" value={charge.id} />
                      <input type="hidden" name="orderId" value={order.id} />
                      <input
                        type="text"
                        name="reason"
                        required
                        aria-label="Lý do hủy phí trục"
                        placeholder="Lý do hủy"
                        className="field__input"
                      />
                      <button
                        type="submit"
                        className="button button--danger"
                        data-testid={`tool-charge-cancel-confirm-${charge.code}`}
                        disabled={pending}
                      >
                        Xác nhận hủy
                      </button>
                      <button
                        type="button"
                        className="button button--ghost"
                        onClick={() => setCancellingId(null)}
                        disabled={pending}
                      >
                        {labelFor("action", "cancel")}
                      </button>
                    </Form>
                  ) : (
                    <button
                      type="button"
                      className="button button--ghost"
                      data-testid={`tool-charge-cancel-${charge.code}`}
                      onClick={() => setCancellingId(charge.id)}
                      disabled={pending}
                    >
                      Hủy nháp
                    </button>
                  )
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
