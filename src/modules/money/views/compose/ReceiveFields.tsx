import { useState } from "react";

import { labelFor } from "../../../../labels/index.ts";
import type { ComposeContext, MoneyFields, ReceiveDraft } from "../commands.ts";
import { commandFromDraft } from "../commands.ts";
import { AccountUnit, CommandForm, Picker } from "./choices.tsx";

const EMPTY: MoneyFields = { account: "sacom", unit: "van_phat", amount: "", note: "" };

export function ReceiveFields({ ctx, submitting }: { ctx: ComposeContext; submitting: boolean }) {
  const customers = ctx.parties.filter((party) => party.stands.includes("customer"));
  const [partnerId, setPartnerId] = useState(customers[0]?.id ?? "");
  const [fields, setFields] = useState<MoneyFields>(EMPTY);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const orders = ctx.orders.filter((order) => order.partnerId === partnerId);
  const draft: ReceiveDraft = {
    document: "receive",
    fields,
    partnerId,
    allocations: orders.flatMap((order) => {
      const amount = amounts[order.id] ?? "";
      return amount.trim() === "" ? [] : [{ orderId: order.id, amount }];
    }),
  };
  const result = commandFromDraft(draft, ctx);
  return (
    <CommandForm
      command={result.ok ? result.command : null}
      disabled={submitting}
      label={labelFor("action", "create_receive_voucher")}
    >
      <Picker
        label={labelFor("entity", "partner")}
        testId="money-receive-partner"
        value={partnerId}
        options={customers.map((party) => ({ id: party.id, label: party.name }))}
        onChange={setPartnerId}
      />
      {orders.map((order) => (
        <label key={order.id} className="field">
          {`${order.code} · Còn phải thu`}
          <input
            className="field__input"
            inputMode="numeric"
            value={amounts[order.id] ?? ""}
            data-testid={`money-allocate-${order.id}`}
            onChange={(event) => setAmounts({ ...amounts, [order.id]: event.target.value })}
          />
        </label>
      ))}
      <AccountUnit fields={fields} onChange={setFields} testId="money-receive" />
    </CommandForm>
  );
}
