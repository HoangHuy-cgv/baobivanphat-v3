import { useState } from "react";

import { Drawer } from "../../../platform/public.ts";
import type { PayCategory } from "../../model/voucher.ts";
import { PAY_CATEGORIES } from "../../model/voucher.ts";
import type { LedgerFilter } from "../../model/board.ts";
import type { VoucherKind } from "../../model/voucher.ts";
import {
  PAY_CHOICE_ORDER,
  chipOf,
  type ComposeContext,
} from "../commands.ts";
import type { ComposeDocument, MoneyRoute } from "../lens.ts";
import { categoryLabel, moneyErrorLabel } from "../labels.ts";
import { ChoiceButtons } from "./choices.tsx";
import { PayFields } from "./PayFields.tsx";
import { ReceiveFields } from "./ReceiveFields.tsx";
import { RefundFields } from "./RefundFields.tsx";
import { TransferFields } from "./TransferFields.tsx";

const CHIPS = [
  { id: "receive", label: "Phiếu thu" },
  { id: "pay", label: "Phiếu chi" },
  { id: "transfer", label: "Chuyển quỹ" },
] as const;

function titleOf(document: ComposeDocument): string {
  if (document === "receive") return "Lập phiếu thu";
  if (document === "transfer") return "Chuyển quỹ";
  return "Tạo phiếu chi";
}

function routeFor(
  kind: VoucherKind,
  state: LedgerFilter,
  document: ComposeDocument,
): MoneyRoute {
  const nextKind = document === "receive" ? "receive" : document === "transfer" ? kind : "pay";
  return { surface: "ledger", kind: nextKind, state, focus: { mode: "compose", document } };
}

function isPayCategory(value: string): value is PayCategory {
  return (PAY_CATEGORIES as readonly string[]).includes(value);
}

export function ComposeForm({
  document,
  kind,
  state,
  ctx,
  submitting,
  error,
  onClose,
  onRoute,
}: {
  document: ComposeDocument;
  kind: VoucherKind;
  state: LedgerFilter;
  ctx: ComposeContext;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onRoute: (route: MoneyRoute) => void;
}) {
  const [category, setCategory] = useState<PayCategory>("supplier_payment");
  const choice = document === "refund" ? "refund" : category;
  return (
    <Drawer isOpen title={titleOf(document)} onClose={onClose}>
      <div className="drawer-form__body" data-testid="money-compose">
        <ChoiceButtons
          label="Loại phiếu"
          testId="money-document"
          value={chipOf(document)}
          options={CHIPS}
          onChange={(chip) => {
            const next: ComposeDocument = chip === "pay" ? "pay" : chip;
            onRoute(routeFor(kind, state, next));
          }}
        />
        {document === "receive" ? <p data-testid="money-receive-category">Thu khách</p> : null}
        {document === "pay" || document === "refund" ? (
          <label className="field">
            Phân loại
            <select
              className="field__input"
              data-testid="money-pay-category"
              value={choice}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "refund") {
                  onRoute(routeFor(kind, state, "refund"));
                  return;
                }
                if (!isPayCategory(value)) return;
                setCategory(value);
                if (document !== "pay") onRoute(routeFor(kind, state, "pay"));
              }}
            >
              {PAY_CHOICE_ORDER.map((item) => (
                <option key={item.document === "refund" ? "refund" : item.category} value={item.document === "refund" ? "refund" : item.category}>
                  {item.document === "refund" ? "Hoàn khách" : categoryLabel(item.category)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {error === null ? null : (
          <p className="strip strip--danger" role="alert">
            {moneyErrorLabel(error)}
          </p>
        )}
        {document === "receive" ? <ReceiveFields key="receive" ctx={ctx} submitting={submitting} /> : null}
        {document === "pay" ? (
          <PayFields key={category} ctx={ctx} category={category} submitting={submitting} />
        ) : null}
        {document === "refund" ? <RefundFields key="refund" ctx={ctx} submitting={submitting} /> : null}
        {document === "transfer" ? <TransferFields key="transfer" ctx={ctx} submitting={submitting} /> : null}
      </div>
    </Drawer>
  );
}
