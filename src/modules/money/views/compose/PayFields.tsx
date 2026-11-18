import { useState, type ReactNode } from "react";

import { labelFor } from "../../../../labels/index.ts";
import type { PayCategory } from "../../../cash/public.ts";
import type { ComposeContext, MoneyFields, PayDraft } from "../commands.ts";
import { commandFromDraft } from "../commands.ts";
import { AccountUnit, ComposeShell, Picker } from "./choices.tsx";

const EMPTY: MoneyFields = { account: "sacom", unit: "van_phat", amount: "", note: "" };

export function PayFields({
  ctx,
  category,
  submitting,
  topSlot,
  categorySlot,
  onClose,
}: {
  ctx: ComposeContext;
  category: PayCategory;
  submitting: boolean;
  topSlot: ReactNode;
  categorySlot: ReactNode;
  onClose: () => void;
}) {
  const suppliers = ctx.parties.filter((party) => party.stands.includes("supplier"));
  const [fields, setFields] = useState<MoneyFields>(EMPTY);
  const [partnerId, setPartnerId] = useState(category === "supplier_payment" ? (suppliers[0]?.id ?? "") : "");
  const [employeeId, setEmployeeId] = useState(ctx.people[0]?.id ?? "");
  const draft = payDraft(category, fields, partnerId, employeeId);
  const result = draft === null ? { ok: false as const } : commandFromDraft(draft, ctx);
  return (
    <ComposeShell
      command={result.ok ? result.command : null}
      disabled={submitting}
      label={labelFor("action", "create_pay_voucher")}
      onClose={onClose}
    >
      {topSlot}
      {categorySlot}
      {category === "salary" ? (
        <Picker
          label={labelFor("entity", "employee")}
          testId="money-pay-employee"
          value={employeeId}
          options={ctx.people.map((person) => ({ id: person.id, label: person.name }))}
          onChange={setEmployeeId}
        />
      ) : (
        <Picker
          label={labelFor("entity", "partner")}
          testId="money-pay-partner"
          value={partnerId}
          options={
            category === "supplier_payment"
              ? suppliers.map((party) => ({ id: party.id, label: party.name }))
              : [
                  { id: "", label: `${labelFor("entity", "partner")} (tùy chọn)` },
                  ...ctx.parties.map((party) => ({ id: party.id, label: party.name })),
                ]
          }
          onChange={setPartnerId}
        />
      )}
      <AccountUnit fields={fields} onChange={setFields} testId="money-pay" />
    </ComposeShell>
  );
}

function payDraft(
  category: PayCategory,
  fields: MoneyFields,
  partnerId: string,
  employeeId: string,
): PayDraft | null {
  if (category === "salary") {
    if (employeeId === "") return null;
    return { document: "pay", category, fields, employeeId };
  }
  if (category === "supplier_payment") {
    if (partnerId === "") return null;
    return { document: "pay", category, fields, partnerId };
  }
  return { document: "pay", category, fields, partnerId: partnerId === "" ? null : partnerId };
}
