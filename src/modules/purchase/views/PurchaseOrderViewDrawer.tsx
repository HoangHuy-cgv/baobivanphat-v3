import { useRef, useState } from "react";
import { labelFor } from "../../../labels/index.ts";
import { Drawer, SmartDate } from "../../platform/public.ts";
import { formatMoney, formatNumber, purchaseOrderTone } from "./format.ts";
import type { PurchaseOrderView } from "./types.ts";

export function PurchaseOrderViewDrawer({
  isOpen,
  order,
  onClose,
  onReceive,
  onOpenReturn,
  onCloseShort,
  onCancelOrder,
  onToggleInvoiced,
}: {
  isOpen: boolean;
  order: PurchaseOrderView | null;
  onClose: () => void;
  onReceive: (payload: {
    orderId: string;
    closeShort?: boolean;
    lines: Array<{ lineId: string; quantity: number }>;
  }) => Promise<void>;
  onOpenReturn: (orderId: string, receiptId?: string) => void;
  onCloseShort: (orderId: string) => Promise<void>;
  onCancelOrder: (orderId: string, reason: string) => Promise<void>;
  onToggleInvoiced?: (orderId: string, invoiced: boolean, invoiceNumber?: string | null | undefined) => Promise<void>;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [receiving, setReceiving] = useState(false);
  const [receiveLines, setReceiveLines] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const invoiceInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || !order) return null;

  const handleStartReceive = () => {
    const init: Record<string, string> = {};
    for (const l of order.lines) {
      init[l.id] = String(Math.max(0, l.quantity - l.netReceived));
    }
    setReceiveLines(init);
    setErrorMsg("");
    setReceiving(true);
  };

  const handleFillAllRemaining = () => {
    const init: Record<string, string> = {};
    for (const l of order.lines) {
      init[l.id] = String(Math.max(0, l.quantity - l.netReceived));
    }
    setReceiveLines(init);
  };

  const handleSubmitReceive = async (closeShort = false) => {
    const parsed = order.lines
      .map((l) => ({
        lineId: l.id,
        quantity: Number(receiveLines[l.id]) || 0,
      }))
      .filter((l) => l.quantity > 0);

    if (parsed.length === 0) {
      setErrorMsg(labelFor("error", "quantity_required"));
      return;
    }

    try {
      setPending(true);
      setErrorMsg("");
      await onReceive({
        orderId: order.id,
        closeShort,
        lines: parsed,
      });
      setReceiving(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setPending(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      setErrorMsg(labelFor("error", "missing_reason"));
      return;
    }
    try {
      setPending(true);
      setErrorMsg("");
      await onCancelOrder(order.id, cancelReason.trim());
      setCancelling(false);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setPending(false);
    }
  };

  const handleCloseShort = async () => {
    try {
      setPending(true);
      setErrorMsg("");
      await onCloseShort(order.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : labelFor("refusal", "unknown_error"));
    } finally {
      setPending(false);
    }
  };

  const hasAnyAction =
    order.actions.cancel ||
    order.actions.close ||
    order.actions.receive ||
    order.actions.return;

  return (
    <Drawer
      isOpen={isOpen}
      title={order.supplier.name}
      status={
        <span
          className={`status-pill status-pill--${purchaseOrderTone(order.state)}`}
          data-testid="po-view-status"
        >
          {labelFor("purchase_order_state", order.state)}
        </span>
      }
      onPrint={() => window.print()}
      onClose={onClose}
    >
      <div className="purchase-drawer-body">
        <table className="purchase-drawer-lines-table">
          <thead>
            <tr>
              <th scope="col">{labelFor("entity", "material")}</th>
              <th scope="col" className="num">{labelFor("field", "quantity")}</th>
              <th scope="col" className="num">{labelFor("field", "unit_price")}</th>
              <th scope="col" className="num">{labelFor("money", "line_amount")}</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <tr key={line.id}>
                <td>{line.name}</td>
                <td className="num">{formatNumber(line.quantity)}</td>
                <td className="num">{formatMoney(line.unitPrice)}</td>
                <td className="num">{formatMoney(line.lineAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {receiving ? (
          <div className="purchase-inline-receive-panel" data-testid="inline-receive-panel">
            <div className="purchase-inline-receive-header">
              <button
                type="button"
                className="button button--ghost button--sm"
                onClick={handleFillAllRemaining}
              >
                Nhận đủ
              </button>
            </div>
            <table className="purchase-drawer-lines-table">
              <thead>
                <tr>
                  <th scope="col">{labelFor("entity", "material")}</th>
                  <th scope="col" className="num">{labelFor("field", "pending_qty")}</th>
                  <th scope="col" className="num">{labelFor("field", "received_qty")}</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => {
                  const rem = Math.max(0, line.quantity - line.netReceived);
                  return (
                    <tr key={`rcv-${line.id}`}>
                      <td>{line.name}</td>
                      <td className="num">{formatNumber(rem)}</td>
                      <td className="num purchase-cell--input">
                        <input
                          type="text"
                          className="purchase-table-input"
                          value={receiveLines[line.id] ?? ""}
                          onChange={(e) =>
                            setReceiveLines((prev) => ({
                              ...prev,
                              [line.id]: e.target.value,
                            }))
                          }
                          data-testid={`receive-qty-input-${line.id}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="order-pay-sheet">
          <div />
          <div className="order-pay">
            <span className="order-pay__label">{labelFor("money", "goods_amount")}</span>
            <span className="num" data-testid="po-subtotal">{formatMoney(order.subtotal)}</span>

            <span className="order-pay__label">{labelFor("money", "vat_amount")}</span>
            <span className="num" data-testid="po-vat">{formatMoney(order.vat)}</span>

            <div className="order-pay__rule" />

            <span className="order-pay__label order-pay__total">{labelFor("money", "grand_total")}</span>
            <span className="num order-pay__total" data-testid="po-amount">{formatMoney(order.amount)}</span>

            <span className="order-pay__label">{labelFor("money", "paid_amount")}</span>
            <span className="num">{formatMoney(order.paid)}</span>

            <div className="order-pay__rule" />

            <span className="order-pay__label order-pay__total--payable">{labelFor("money", "payable")}</span>
            <span className="num order-pay__total--payable">
              {formatMoney(order.payable)}
            </span>
          </div>
        </div>

        {order.receipts.length > 0 ? (
          <div className="purchase-receipts-list">
            {order.receipts.map((rcpt) => {
              const receivedQty = rcpt.lines.reduce((acc, l) => acc + l.quantity, 0);
              return (
                <div key={rcpt.id} className="purchase-receipt-row">
                  <span>
                    <strong><SmartDate at={rcpt.createdAt} /></strong> —{" "}
                    {rcpt.isReturn ? (
                      <span className="status-pill status-pill--danger">
                        {labelFor("entity", "receipt_return")}
                      </span>
                    ) : (
                      <span className="status-pill status-pill--success">
                        {labelFor("receipt_state", rcpt.state)}
                      </span>
                    )}{" "}
                    ({formatNumber(receivedQty)})
                  </span>
                  <div className="purchase-receipt-actions">
                    {rcpt.proofPhotoUrl ? (
                      <a
                        href={rcpt.proofPhotoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="status-pill status-pill--primary"
                      >
                        Xem ảnh
                      </a>
                    ) : null}
                    {!rcpt.isReturn && rcpt.state === "receipt_done" ? (
                      <button
                        type="button"
                        className="button button--secondary button--sm"
                        data-testid="po-return-open-btn"
                        onClick={() => onOpenReturn(order.id, rcpt.id)}
                      >
                        Trả hàng
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {onToggleInvoiced && order.state !== "cancel" ? (
          <div className="purchase-invoice-row">
            <label className="purchase-checkbox-label">
              <input
                type="checkbox"
                checked={order.invoiced}
                data-testid="po-toggle-invoiced"
                onChange={(e) => onToggleInvoiced(order.id, e.target.checked, invoiceInputRef.current?.value ?? null)}
              />
              {order.invoiced ? labelFor("money", "invoiced") : labelFor("invoice", "not_issued")}
              {order.invoiceNumber ? ` · ${order.invoiceNumber}` : null}
            </label>
            <input
              key={`${order.id}:${order.invoiceNumber ?? ""}`}
              ref={invoiceInputRef}
              type="text"
              className="purchase-table-input"
              defaultValue={order.invoiceNumber ?? ""}
              placeholder={labelFor("invoice", "invoice_number")}
              aria-label={labelFor("invoice", "invoice_number")}
              data-testid="po-invoice-number-input"
            />
          </div>
        ) : null}

        {errorMsg ? (
          <div className="status-pill status-pill--danger" role="alert">
            {errorMsg}
          </div>
        ) : null}

        {cancelling ? (
          <div className="purchase-cancel-box">
            <input
              type="text"
              className="field__input"
              placeholder="Lý do hủy đơn..."
              aria-label="Lý do hủy đơn"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              data-testid="po-cancel-reason-input"
            />
            <div className="purchase-cancel-actions">
              <button
                type="button"
                className="button button--danger"
                data-testid="po-cancel-submit-btn"
                onClick={handleConfirmCancel}
                disabled={pending}
              >
                Xác nhận hủy
              </button>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setCancelling(false)}
                disabled={pending}
              >
                {labelFor("action", "cancel")}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {receiving ? (
        <div className="drawer-footer">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => setReceiving(false)}
            disabled={pending}
          >
            {labelFor("action", "cancel")}
          </button>
          <div className="drawer-footer__actions">
            <button
              type="button"
              className="button button--secondary"
              data-testid="receive-close-submit-btn"
              onClick={() => handleSubmitReceive(true)}
              disabled={pending}
            >
              {labelFor("action", "close_purchase_order")}
            </button>
            <button
              type="button"
              className="button button--primary"
              data-testid="receive-submit-btn"
              onClick={() => handleSubmitReceive(false)}
              disabled={pending}
            >
              {labelFor("action", "desktop_receipt_post")}
            </button>
          </div>
        </div>
      ) : hasAnyAction && !cancelling ? (
        <div className="drawer-footer">
          {order.actions.cancel ? (
            <button
              type="button"
              className="button button--danger"
              data-testid="po-cancel-open-btn"
              onClick={() => setCancelling(true)}
              disabled={pending}
            >
              Hủy đơn
            </button>
          ) : null}

          <div className="drawer-footer__actions">
            {order.actions.close ? (
              <button
                type="button"
                className="button button--secondary"
                data-testid="po-close-short-btn"
                onClick={handleCloseShort}
                disabled={pending}
              >
                {labelFor("action", "close_purchase_order")}
              </button>
            ) : null}

            {order.actions.receive ? (
              <button
                type="button"
                className="button button--primary"
                data-testid="po-receive-open-btn"
                onClick={handleStartReceive}
                disabled={pending}
              >
                {labelFor("action", "desktop_receipt_post")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Drawer>
  );
}
