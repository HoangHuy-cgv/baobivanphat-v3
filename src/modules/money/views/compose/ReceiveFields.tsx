import { useState } from "react";

import type { ReceiveCategory } from "../../../cash/public.ts";
import type { ComposeContext, MoneyFields, ReceiveDraft } from "../commands.ts";
import { RECEIVE_CHOICE_ORDER, commandFromDraft } from "../commands.ts";
import { categoryLabel } from "../labels.ts";
import { AccountUnit, ChoiceButtons, CommandForm, Picker } from "./choices.tsx";

const EMPTY: MoneyFields = { account: "sacom", unit: "van_phat", amount: "", note: "" };

const NO_PARTNER = "";

export function ReceiveFields({ ctx, submitting }: { ctx: ComposeContext; submitting: boolean }) {
  const customers = ctx.parties.filter((party) => party.stands.includes("customer"));
  const [category, setCategory] = useState<ReceiveCategory>("customer_receipt");
  const [partnerId, setPartnerId] = useState(customers[0]?.id ?? "");
  const [fields, setFields] = useState<MoneyFields>(EMPTY);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const needsPartner = category === "customer_receipt";
  const takesPartner = category !== "scrap_sale";
  const orders = needsPartner ? ctx.orders.filter((order) => order.partnerId === partnerId) : [];
  const draft: ReceiveDraft = {
    document: "receive",
    category,
    fields,
    partnerId: takesPartner ? partnerId : NO_PARTNER,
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
      label="Lập phiếu thu"
    >
      <ChoiceButtons
        label="Phân loại"
        testId="money-receive-category"
        value={category}
        options={RECEIVE_CHOICE_ORDER.map((id) => ({ id, label: categoryLabel(id, "receive") }))}
        onChange={setCategory}
      />
      {takesPartner ? (
        <Picker
          label="Đối tác"
          testId="money-receive-partner"
          value={partnerId}
          options={
            needsPartner
              ? customers.map((party) => ({ id: party.id, label: party.name }))
              : [
                  { id: NO_PARTNER, label: "Không chọn đối tác" },
                  ...customers.map((party) => ({ id: party.id, label: party.name })),
                ]
          }
          onChange={setPartnerId}
        />
      ) : null}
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
