import { useState } from "react";
import { Form } from "react-router";

import { Drawer, SmartDate } from "../../../platform/public.ts";
import type { FilmTradeView } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { MoneyCommand } from "../commands.ts";
import { formatDong, moneyErrorLabel } from "../labels.ts";

const QUANTITY = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 });

function sellerText(trade: FilmTradeView): string {
  return trade.kind === "purchase"
    ? labelFor("film_purchase_seller", trade.seller)
    : labelFor("entity", "customer");
}

export function FilmTradeDrawer({
  trade,
  submitting,
  error,
  onClose,
}: {
  trade: FilmTradeView;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
}) {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [reason, setReason] = useState("");
  const command: MoneyCommand =
    trade.kind === "purchase"
      ? { kind: "cancel-film-purchase", purchaseId: trade.id, reason: reason.trim() }
      : { kind: "cancel-tue-nhi-film-sale", saleId: trade.id, reason: reason.trim() };
  return (
    <Drawer
      isOpen
      title={trade.code}
      status={
        <span className={`money-status ${trade.state === "cancel" ? "money-status--cancel" : "money-status--posted"}`}>
          {labelFor("cash_voucher_state", trade.state)}
        </span>
      }
      onClose={onClose}
    >
      <div className="drawer-view">
        <div className="drawer-view__body">
          <dl className="money-spec-grid">
            <div className="money-spec-item">
              <dt>{labelFor("field", "date")}</dt>
              <dd className="num-tabular">{<SmartDate at={trade.createdAt} />}</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("field", "film_seller")}</dt>
              <dd>{sellerText(trade)}</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("entity", "partner")}</dt>
              <dd>{trade.partnerName ?? "—"}</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("entity", "material")}</dt>
              <dd>{trade.materialName}</dd>
            </div>
            {trade.note === null ? null : (
              <div className="money-spec-item">
                <dt>Ghi chú</dt>
                <dd>{trade.note}</dd>
              </div>
            )}
            <div className="money-spec-item">
              <dt>{labelFor("field", "quantity")}</dt>
              <dd className="num-tabular">{QUANTITY.format(trade.quantity)} kg</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("field", "unit_price")}</dt>
              <dd className="num-tabular">{formatDong(trade.unitPrice)}</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("money", "goods_amount")}</dt>
              <dd className="num-tabular">{formatDong(trade.subtotal)}</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("money", "vat_amount")}</dt>
              <dd className="num-tabular">{formatDong(trade.vat)}</dd>
            </div>
            <div className="money-spec-item">
              <dt>{labelFor("money", "grand_total")}</dt>
              <dd className="num-tabular">{formatDong(trade.total)}</dd>
            </div>
          </dl>
          {error === null ? null : (
            <p className="strip strip--danger" role="alert">
              {moneyErrorLabel(error)}
            </p>
          )}
        </div>
        {trade.state !== "posted" ? null : (
          <div className="drawer-footer">
            {confirmingCancel ? (
              <Form method="post" className="money-cancel-bar">
                {reason.trim() === "" ? null : <input type="hidden" name="command" value={JSON.stringify(command)} />}
                <input
                  className="field__input"
                  aria-label="Lý do hủy chứng từ màng"
                  placeholder="Nhập lý do hủy chứng từ màng..."
                  value={reason}
                  required
                  autoFocus
                  onChange={(event) => setReason(event.target.value)}
                />
                <button type="button" className="button button--ghost" onClick={() => setConfirmingCancel(false)}>
                  Quay lại
                </button>
                <button type="submit" className="button button--danger" disabled={submitting || reason.trim() === ""}>
                  {trade.kind === "purchase"
                    ? labelFor("action", "cancel_film_purchase")
                    : labelFor("action", "cancel_tue_nhi_film_sale")}
                </button>
              </Form>
            ) : (
              <button
                type="button"
                className="button button--danger"
                disabled={submitting}
                onClick={() => setConfirmingCancel(true)}
              >
                {trade.kind === "purchase"
                  ? labelFor("action", "cancel_film_purchase")
                  : labelFor("action", "cancel_tue_nhi_film_sale")}
              </button>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}
