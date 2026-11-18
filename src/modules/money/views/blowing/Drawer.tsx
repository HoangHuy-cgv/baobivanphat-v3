import { useState } from "react";

import { Drawer } from "../../../platform/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { ResolvedBlowingFocus } from "../lens.ts";
import { categoryLabel, formatMoneyDate, moneyErrorLabel } from "../labels.ts";
import { CancelBar } from "../compose/choices.tsx";

const AMOUNT_LABEL = labelFor("field", "amount");

export function BlowingDrawer({
  focus,
  submitting,
  error,
  onClose,
}: {
  focus: Extract<ResolvedBlowingFocus, { mode: "view" }>;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
}) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const cancel = focus.actions.find((action) => action.type === "cancel");
  const title =
    focus.row.note !== null && focus.row.note.trim() !== ""
      ? focus.row.note.trim()
      : categoryLabel(focus.row.category, focus.row.kind);

  return (
    <Drawer
      isOpen
      title={title}
      status={
        <span className="money-status money-status--posted">
          {labelFor("cash_voucher_state", "posted")}
        </span>
      }
      onClose={onClose}
    >
      <div className="drawer-view">
        <div className="drawer-view__body">
          <dl className="money-spec-grid">
            <div className="money-spec-item">
              <dt>Ngày</dt>
              <dd className="num-tabular">{formatMoneyDate(focus.row.createdAt)}</dd>
            </div>
            {focus.grid.map((field) => {
              const isMainAmount = field.label === AMOUNT_LABEL;
              const ddClass = isMainAmount
                ? `num-tabular ${focus.row.kind === "receive" ? "money-spec-item__in" : "money-spec-item__out"}`
                : undefined;
              const displayValue = isMainAmount
                ? `${focus.row.kind === "receive" ? "+" : "-"}${field.value}`
                : field.value;
              return (
                <div className="money-spec-item" key={field.label}>
                  <dt>{field.label}</dt>
                  <dd className={ddClass}>{displayValue}</dd>
                </div>
              );
            })}
          </dl>
          {error === null ? null : (
            <p className="strip strip--danger" role="alert">
              {moneyErrorLabel(error)}
            </p>
          )}
        </div>
        <div
          className={
            cancel !== undefined && !confirmingCancel
              ? "drawer-footer drawer-footer--between"
              : "drawer-footer"
          }
        >
          {confirmingCancel && cancel !== undefined ? (
            <CancelBar
              voucherId={cancel.voucherId}
              required
              submitting={submitting}
              onBack={() => setConfirmingCancel(false)}
            />
          ) : (
            <>
              {cancel === undefined ? null : (
                <button
                  type="button"
                  className="button button--danger"
                  disabled={submitting}
                  onClick={() => setConfirmingCancel(true)}
                >
                  {labelFor("action", "cancel_voucher")}
                </button>
              )}
              <button type="button" className="button button--ghost" onClick={onClose}>
                {labelFor("action", "close")}
              </button>
            </>
          )}
        </div>
      </div>
    </Drawer>
  );
}
