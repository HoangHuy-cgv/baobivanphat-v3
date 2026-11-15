import { useState } from "react";

import { Drawer } from "../../../platform/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { LedgerAction } from "../../../cash/public.ts";
import type { MoneyCommand } from "../commands.ts";
import type { ResolvedLedgerFocus } from "../lens.ts";
import { moneyErrorLabel, stateLabel } from "../labels.ts";
import { CommandForm, Picker } from "../compose/choices.tsx";

export function LedgerDrawer({
  focus,
  submitting,
  error,
  onClose,
}: {
  focus: Extract<ResolvedLedgerFocus, { mode: "view" }>;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
}) {
  return (
    <Drawer
      isOpen
      title={focus.row.code}
      status={<span>{stateLabel(focus.row.state)}</span>}
      onClose={onClose}
    >
      <div className="drawer-view">
        <div className="drawer-view__body">
          <p>{focus.subject}</p>
          <dl className="property-list">
            {focus.grid.map((field) => (
              <div className="property-item" key={field.label}>
                <dt>{field.label}</dt>
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
          {error === null ? null : (
            <p className="strip strip--danger" role="alert">
              {moneyErrorLabel(error)}
            </p>
          )}
          {focus.actions.map((action) => {
            switch (action.type) {
              case "post":
                return (
                  <CommandForm
                    key="post"
                    command={{ kind: "post", voucherId: action.voucherId }}
                    disabled={submitting}
                    label="Ghi sổ"
                  />
                );
              case "cancel":
                return <CancelFields key="cancel" action={action} submitting={submitting} />;
              case "allocate":
                return <AllocateFields key="allocate" action={action} submitting={submitting} />;
              default: {
                const unreachable: never = action;
                return unreachable;
              }
            }
          })}
        </div>
      </div>
    </Drawer>
  );
}

function CancelFields({
  action,
  submitting,
}: {
  action: Extract<LedgerAction, { type: "cancel" }>;
  submitting: boolean;
}) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  const blocked = action.reason === "required" && trimmed === "";
  const command: MoneyCommand = {
    kind: "cancel",
    voucherId: action.voucherId,
    reason: trimmed === "" ? null : trimmed,
  };
  return (
    <CommandForm
      command={blocked ? null : command}
      disabled={submitting}
      label={labelFor("action", "cancel_voucher")}
      danger
    >
      <label className="field">
        Lý do
        <input
          className="field__input"
          value={reason}
          required={action.reason === "required"}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
    </CommandForm>
  );
}

function AllocateFields({
  action,
  submitting,
}: {
  action: Extract<LedgerAction, { type: "allocate" }>;
  submitting: boolean;
}) {
  const [orderId, setOrderId] = useState(action.orders[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const value = Number(amount);
  const allowed = action.orders.some((order) => order.id === orderId);
  const ready = allowed && Number.isInteger(value) && value > 0 && value <= action.remaining;
  const command: MoneyCommand | null = ready
    ? { kind: "allocate", voucherId: action.voucherId, orderId, allocatedAmount: value }
    : null;
  return (
    <CommandForm command={command} disabled={submitting} label="Phân bổ">
      <Picker
        label={labelFor("entity", "sales_order")}
        testId="money-allocate-order"
        value={orderId}
        options={action.orders.map((order) => ({ id: order.id, label: order.code }))}
        onChange={setOrderId}
      />
      <label className="field">
        {labelFor("field", "amount")}
        <input
          className="field__input"
          inputMode="numeric"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
    </CommandForm>
  );
}
