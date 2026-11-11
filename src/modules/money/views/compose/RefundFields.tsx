import { useState } from "react";

import { formatDong } from "../labels.ts";
import type { ComposeContext, MoneyFields, RefundDraft } from "../commands.ts";
import { commandFromDraft } from "../commands.ts";
import { AccountUnit, CommandForm, Picker } from "./choices.tsx";

const EMPTY: MoneyFields = { account: "sacom", unit: "van_phat", amount: "", note: "" };

export function RefundFields({ ctx, submitting }: { ctx: ComposeContext; submitting: boolean }) {
  const customers = ctx.parties.filter((party) => party.stands.includes("customer"));
  const [partnerId, setPartnerId] = useState(customers[0]?.id ?? "");
  const [fields, setFields] = useState<MoneyFields>(EMPTY);
  const receipts = ctx.receipts.filter((receipt) => receipt.partnerId === partnerId);
  const [voucherId, setVoucherId] = useState(receipts[0]?.id ?? "");
  const selected = receipts.some((receipt) => receipt.id === voucherId) ? voucherId : (receipts[0]?.id ?? "");
  const draft: RefundDraft = { document: "refund", fields, partnerId, voucherId: selected };
  const result = commandFromDraft(draft, ctx);
  return (
    <CommandForm command={result.ok ? result.command : null} disabled={submitting} label="Tạo phiếu chi">
      <Picker
        label="Đối tác"
        testId="money-refund-partner"
        value={partnerId}
        options={customers.map((party) => ({ id: party.id, label: party.name }))}
        onChange={setPartnerId}
      />
      <Picker
        label="Phiếu thu"
        testId="money-refund-receipt"
        value={selected}
        options={receipts.map((receipt) => ({
          id: receipt.id,
          label: `${receipt.code} · ${formatDong(receipt.unallocatedAmount)}`,
        }))}
        onChange={setVoucherId}
      />
      <AccountUnit fields={fields} onChange={setFields} testId="money-refund" />
    </CommandForm>
  );
}
