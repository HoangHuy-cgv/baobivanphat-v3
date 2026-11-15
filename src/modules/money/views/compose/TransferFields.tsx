import { useState } from "react";

import type { AccountingUnit, FinancialAccount } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { ComposeContext, TransferDraft } from "../commands.ts";
import { commandFromDraft } from "../commands.ts";
import { ACCOUNT_CHOICES, UNIT_CHOICES, accountLabel, unitLabel } from "../labels.ts";
import { ChoiceButtons, CommandForm } from "./choices.tsx";

export function TransferFields({ ctx, submitting }: { ctx: ComposeContext; submitting: boolean }) {
  const [fromAccount, setFromAccount] = useState<FinancialAccount>("sacom");
  const [toAccount, setToAccount] = useState<FinancialAccount>("acb");
  const [unit, setUnit] = useState<AccountingUnit>("van_phat");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const draft: TransferDraft = { document: "transfer", fromAccount, toAccount, unit, amount, note };
  const result = commandFromDraft(draft, ctx);
  return (
    <CommandForm
      command={result.ok ? result.command : null}
      disabled={submitting}
      label={labelFor("action", "transfer_voucher")}
    >
      <ChoiceButtons
        label={labelFor("field", "account")}
        testId="money-transfer-from"
        value={fromAccount}
        options={ACCOUNT_CHOICES.map((id) => ({ id, label: accountLabel(id) }))}
        onChange={setFromAccount}
      />
      <ChoiceButtons
        label={labelFor("field", "counter_account")}
        testId="money-transfer-to"
        value={toAccount}
        options={ACCOUNT_CHOICES.map((id) => ({ id, label: accountLabel(id) }))}
        onChange={setToAccount}
      />
      <ChoiceButtons
        label={labelFor("accounting_unit", "unit")}
        testId="money-transfer-unit"
        value={unit}
        options={UNIT_CHOICES.map((id) => ({ id, label: unitLabel(id) }))}
        onChange={setUnit}
      />
      <label className="field">
        {labelFor("field", "amount")}
        <input
          className="field__input"
          inputMode="numeric"
          value={amount}
          data-testid="money-transfer-amount"
          onChange={(event) => setAmount(event.target.value)}
        />
      </label>
      <label className="field">
        Ghi chú
        <input className="field__input" value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
    </CommandForm>
  );
}
