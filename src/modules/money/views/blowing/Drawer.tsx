import { useState } from "react";

import { Drawer } from "../../../platform/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { MoneyCommand } from "../commands.ts";
import type { ResolvedBlowingFocus } from "../lens.ts";
import { moneyErrorLabel } from "../labels.ts";
import { CommandForm } from "../compose/choices.tsx";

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
  const cancel = focus.actions.find((action) => action.type === "cancel");
  return (
    <Drawer isOpen title={focus.row.code} status={<span>{labelFor("cash_voucher_state", "posted")}</span>} onClose={onClose}>
      <div className="drawer-view">
        <div className="drawer-view__body">
          <p>{focus.row.note ?? ""}</p>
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
          {cancel === undefined ? null : <CancelFields voucherId={cancel.voucherId} submitting={submitting} />}
        </div>
      </div>
    </Drawer>
  );
}

function CancelFields({ voucherId, submitting }: { voucherId: string; submitting: boolean }) {
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();
  const command: MoneyCommand | null =
    trimmed === "" ? null : { kind: "cancel", voucherId, reason: trimmed };
  return (
    <CommandForm
      command={command}
      disabled={submitting}
      label={labelFor("action", "cancel_voucher")}
      danger
    >
      <label className="field">
        Lý do
        <input className="field__input" value={reason} required onChange={(event) => setReason(event.target.value)} />
      </label>
    </CommandForm>
  );
}
