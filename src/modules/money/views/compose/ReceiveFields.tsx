import { useState, type ReactNode } from "react";

import { labelFor } from "../../../../labels/index.ts";
import type { ComposeContext, MoneyFields, ReceiveDraft } from "../commands.ts";
import { commandFromDraft } from "../commands.ts";
import { formatDong } from "../labels.ts";
import { AccountUnit, AmountBox, ComposeShell, Picker } from "./choices.tsx";

const EMPTY: MoneyFields = { account: "sacom", unit: "van_phat", amount: "", note: "" };

export function ReceiveFields({
  ctx,
  submitting,
  topSlot,
  onClose,
}: {
  ctx: ComposeContext;
  submitting: boolean;
  topSlot: ReactNode;
  onClose: () => void;
}) {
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

  function switchPartner(nextId: string) {
    setPartnerId(nextId);
    setAmounts({});
    setFields({ ...fields, amount: "" });
  }

  function setAllocation(orderId: string, digits: string) {
    const next = { ...amounts, [orderId]: digits };
    setAmounts(next);
    const totalAllocated = orders.reduce((sum, order) => sum + Number(next[order.id] || 0), 0);
    const currentAmount = Number(fields.amount || 0);
    if (totalAllocated > currentAmount) {
      setFields({ ...fields, amount: String(totalAllocated) });
    }
  }

  return (
    <ComposeShell
      command={result.ok ? result.command : null}
      disabled={submitting}
      label={labelFor("action", "create_receive_voucher")}
      onClose={onClose}
    >
      {topSlot}
      <Picker
        label={labelFor("entity", "partner")}
        testId="money-receive-partner"
        value={partnerId}
        options={customers.map((party) => ({ id: party.id, label: party.name }))}
        onChange={switchPartner}
      />
      <AccountUnit fields={fields} onChange={setFields} testId="money-receive" />
      {orders.length > 0 ? (
        <div className="money-section">
          <div className="money-alloc-list">
            {orders.map((order) => (
              <div key={order.id} className="money-alloc-row">
                <span className="money-alloc-row__code">{order.code}</span>
                <button
                  type="button"
                  className="money-alloc-row__due"
                  title={labelFor("money", "order_receivable")}
                  onClick={() => setAllocation(order.id, String(order.receivable))}
                >
                  {formatDong(order.receivable)}
                </button>
                <AmountBox
                  label={`${order.code} · ${labelFor("money", "order_receivable")}`}
                  value={amounts[order.id] ?? ""}
                  testId={`money-allocate-${order.id}`}
                  onChange={(digits) => setAllocation(order.id, digits)}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </ComposeShell>
  );
}
