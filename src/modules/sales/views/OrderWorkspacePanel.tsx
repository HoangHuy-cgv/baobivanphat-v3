import { useState } from "react";
import { Form, Link } from "react-router";

import { ROUTES, type OrderView, type Route } from "../model/order.ts";
import { formatAmount } from "./frame.ts";
import { ACCOUNT_LABEL, PAYMENT_LABEL, ROUTE_LABEL } from "./labels.ts";
import type { OrderVoucherRow, OrderWorkspaceBody } from "./sales-decode.ts";

export type DrawerSubView =
  | null
  | { kind: "record-pt" }
  | { kind: "allocate-pt" }
  | { kind: "voucher-view"; voucher: OrderVoucherRow };

const VOUCHER_STATE_LABEL: Record<OrderVoucherRow["state"], string> = {
  draft: "Nháp",
  posted: "Đã ghi sổ",
  cancel: "Đã hủy",
};

type AccountCode = keyof typeof ACCOUNT_LABEL;

function accountLabel(account: string): string {
  if (account in ACCOUNT_LABEL) {
    return ACCOUNT_LABEL[account as AccountCode];
  }
  return account;
}

function nextStepSummary(order: OrderView, nextStep: string): string {
  if (nextStep === "cancelled") return "Đơn hàng đã hủy.";
  if (nextStep === "completed") return "Đã giao đủ hàng và thu đủ tiền.";
  if (nextStep === "collect_deposit") {
    const target = order.requiredDeposit ?? 0;
    const due = Math.max(0, target - order.orderPaid);
    return `Cần thu đủ tiền cọc Gate 1 (${formatAmount(target)}; còn thiếu ${formatAmount(due)}) trước khi Chốt đơn.`;
  }
  if (nextStep === "confirm_order") {
    return order.paymentMode === "postpaid"
      ? "Khách công nợ (sau giao): đủ điều kiện bấm Chốt đơn."
      : "Đã thu đủ cọc Gate 1: đủ điều kiện bấm Chốt đơn.";
  }
  if (nextStep === "select_route") {
    return "Đơn túi màng ghép đã chốt — chờ Quản lý sản xuất chọn Tuyến trước khi PO/SX.";
  }
  if (nextStep === "collect_receivable") {
    return `Đã giao đủ hàng — còn phải thu ${formatAmount(order.orderReceivable)}.`;
  }
  return "Sẵn sàng triển khai mua hàng, gia công in và sản xuất.";
}

export function OrderWorkspacePanel({
  order,
  workspace,
  subView,
  pending,
  onSubView,
}: {
  order: OrderView;
  workspace: OrderWorkspaceBody | null;
  subView: DrawerSubView;
  pending: boolean;
  onSubView: (view: DrawerSubView) => void;
}) {
  const defaultCollectAmount =
    order.state === "draft" && order.requiredDeposit !== null
      ? Math.max(0, order.requiredDeposit - order.orderPaid)
      : order.orderReceivable;
  const [account, setAccount] = useState<AccountCode>("sacom");
  const [amount, setAmount] = useState(() =>
    defaultCollectAmount > 0 ? String(defaultCollectAmount) : "",
  );
  const [note, setNote] = useState("");
  const [allocVoucherId, setAllocVoucherId] = useState("");
  const [allocAmount, setAllocAmount] = useState("");
  const [reasonText, setReasonText] = useState("");

  if (workspace === null) {
    return (
      <section className="drawer-section">
        <p className="sales-hint">Đang tải chứng từ & bước tiếp theo…</p>
      </section>
    );
  }

  const { permissions, vouchers, unallocatedReceipts, nextStep } = workspace;

  if (subView?.kind === "record-pt") {
    return (
      <section className="drawer-section" data-testid="sales-subview-record-pt">
        <div className="sales-subview-head">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => onSubView(null)}
            data-testid="sales-subview-back"
          >
            ← Quay lại
          </button>
          <h4>Lập phiếu thu — {order.customer.name}</h4>
        </div>
        <Form method="post" className="order-create">
          <input type="hidden" name="intent" value="record-pt" />
          <input type="hidden" name="id" value="" />
          <input type="hidden" name="orderId" value={order.id} />
          <input type="hidden" name="partnerId" value={order.customer.id} />
          <label className="field">
            <span className="field__label">Tài khoản nhận</span>
            <select
              name="account"
              aria-label="Tài khoản nhận"
              data-testid="sales-pt-account"
              className="field__input"
              value={account}
              onChange={(event) => setAccount(event.target.value as AccountCode)}
            >
              {(Object.entries(ACCOUNT_LABEL) as [AccountCode, string][]).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field__label">Số tiền (đ)</span>
            <input
              type="number"
              name="amount"
              min={1}
              step={1}
              aria-label="Số tiền thu"
              data-testid="sales-pt-amount"
              className="field__input num"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field__label">Ghi chú</span>
            <input
              type="text"
              name="note"
              aria-label="Ghi chú phiếu thu"
              data-testid="sales-pt-note"
              className="field__input"
              placeholder="Nội dung thu cọc / thanh toán"
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <p className="sales-hint">
            {permissions.canApproveReceipt
              ? "Phiếu thu sẽ ghi sổ ngay và cộng vào Đã thu."
              : "Bán hàng lập ở trạng thái Nháp — cần Kế toán hoặc Giám đốc Ghi sổ mới mở khóa Gate 1."}
          </p>
          <div className="drawer-footer">
            <button
              type="button"
              className="button button--ghost"
              onClick={() => onSubView(null)}
              disabled={pending}
            >
              Hủy
            </button>
            <button
              type="submit"
              data-testid="sales-pt-submit"
              className="button button--primary"
              disabled={pending || Number(amount) <= 0}
            >
              Lưu phiếu thu
            </button>
          </div>
        </Form>
      </section>
    );
  }

  if (subView?.kind === "allocate-pt") {
    const selected =
      unallocatedReceipts.find((entry) => entry.id === allocVoucherId) ??
      unallocatedReceipts[0] ??
      null;
    const dueCap =
      order.state === "draft"
        ? Math.max(order.orderTotal - order.orderPaid, 0)
        : order.orderReceivable;
    const suggested = selected
      ? Math.min(selected.unallocatedAmount, dueCap || selected.unallocatedAmount)
      : 0;
    const currentAmount = allocAmount === "" ? String(suggested) : allocAmount;

    return (
      <section className="drawer-section" data-testid="sales-subview-allocate-pt">
        <div className="sales-subview-head">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => onSubView(null)}
            data-testid="sales-subview-back"
          >
            ← Quay lại
          </button>
          <h4>Phân bổ tiền ứng trước</h4>
        </div>
        {selected === null ? (
          <p className="sales-hint">Khách hàng chưa có phiếu thu đã ghi sổ còn dư.</p>
        ) : (
          <Form method="post" className="order-create">
            <input type="hidden" name="intent" value="allocate-pt" />
            <input type="hidden" name="id" value={selected.id} />
            <input type="hidden" name="orderId" value={order.id} />
            <label className="field">
              <span className="field__label">Phiếu thu còn dư</span>
              <select
                className="field__input"
                aria-label="Phiếu thu còn dư"
                data-testid="sales-alloc-voucher"
                value={selected.id}
                onChange={(event) => {
                  setAllocVoucherId(event.target.value);
                  setAllocAmount("");
                }}
              >
                {unallocatedReceipts.map((receipt) => (
                  <option key={receipt.id} value={receipt.id}>
                    {receipt.code} — Dư {formatAmount(receipt.unallocatedAmount)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">Số tiền phân bổ (đ)</span>
              <input
                type="number"
                name="allocatedAmount"
                min={1}
                max={selected.unallocatedAmount}
                step={1}
                aria-label="Số tiền phân bổ"
                data-testid="sales-alloc-amount"
                className="field__input num"
                value={currentAmount}
                onChange={(event) => setAllocAmount(event.target.value)}
              />
            </label>
            <div className="drawer-footer">
              <button type="button" className="button button--ghost" onClick={() => onSubView(null)}>
                Hủy
              </button>
              <button
                type="submit"
                data-testid="sales-alloc-submit"
                className="button button--primary"
                disabled={pending || Number(currentAmount) <= 0}
              >
                Phân bổ vào đơn
              </button>
            </div>
          </Form>
        )}
      </section>
    );
  }

  if (subView?.kind === "voucher-view") {
    const voucher = subView.voucher;
    return (
      <section className="drawer-section" data-testid="sales-subview-voucher-view">
        <div className="sales-subview-head">
          <button
            type="button"
            className="button button--ghost"
            onClick={() => onSubView(null)}
            data-testid="sales-subview-back"
          >
            ← Quay lại
          </button>
          <h4>Phiếu thu {voucher.code}</h4>
        </div>
        <dl className="property-list">
          <div className="property-item">
            <dt>Trạng thái</dt>
            <dd>{VOUCHER_STATE_LABEL[voucher.state]}</dd>
          </div>
          <div className="property-item">
            <dt>Tài khoản</dt>
            <dd>{accountLabel(voucher.account)}</dd>
          </div>
          <div className="property-item">
            <dt>Tổng phiếu thu</dt>
            <dd className="num">{formatAmount(voucher.amount)}</dd>
          </div>
          <div className="property-item">
            <dt>Phân bổ vào đơn</dt>
            <dd className="num">{formatAmount(voucher.allocatedAmount)}</dd>
          </div>
          {voucher.note ? (
            <div className="property-item">
              <dt>Ghi chú</dt>
              <dd>{voucher.note}</dd>
            </div>
          ) : null}
        </dl>
      </section>
    );
  }

  const canCollectMoney =
    order.state !== "cancel" &&
    (order.state === "draft" || order.orderReceivable > 0) &&
    permissions.canRecordReceipt;
  const canShowAllocate =
    order.state !== "cancel" &&
    permissions.canAllocateAdvance &&
    unallocatedReceipts.length > 0 &&
    (order.state === "draft" || order.orderReceivable > 0);
  const showRouteCard = order.state === "sale" && order.productGroup === "laminated_pouch";
  const pendingDraftVouchers = vouchers.filter((entry) => entry.state === "draft");

  return (
    <>
      <section className="drawer-section sales-next-step" data-testid="sales-next-step">
        <h4 className="drawer-section__title">Bước tiếp theo</h4>
        <p className="sales-next-step__summary">{nextStepSummary(order, nextStep)}</p>

        {showRouteCard ? (
          <div className="sales-route-block" data-testid="sales-route-block">
            <span className="field__label">
              Tuyến túi màng ghép {order.purchaseNoted ? "(Đã khóa vì đã có PO/SX)" : ""}
            </span>
            {permissions.canSelectRoute ? (
              <div className="order-choices" role="group" aria-label="Chọn tuyến">
                {ROUTES.map((routeKey: Route) => (
                  <Form method="post" key={routeKey}>
                    <input type="hidden" name="intent" value="route" />
                    <input type="hidden" name="id" value={order.id} />
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="route" value={routeKey} />
                    <button
                      type="submit"
                      data-testid={`sales-route-${routeKey}`}
                      className={order.route === routeKey ? "is-on" : ""}
                      disabled={pending}
                    >
                      {ROUTE_LABEL[routeKey]}
                    </button>
                  </Form>
                ))}
              </div>
            ) : (
              <p className="sales-hint" data-testid="sales-route-readonly">
                {order.route ? ROUTE_LABEL[order.route] : "Chưa chọn tuyến (chờ Quản lý sản xuất)"}
              </p>
            )}
          </div>
        ) : null}

        <div className="sales-step-actions">
          {canCollectMoney ? (
            <button
              type="button"
              className="button"
              data-testid="sales-open-record-pt"
              onClick={() => {
                const due =
                  order.state === "draft" && order.requiredDeposit !== null
                    ? Math.max(0, order.requiredDeposit - order.orderPaid)
                    : order.orderReceivable;
                setAmount(due > 0 ? String(due) : "");
                onSubView({ kind: "record-pt" });
              }}
            >
              Lập phiếu thu
            </button>
          ) : null}
          {canShowAllocate ? (
            <button
              type="button"
              className="button"
              data-testid="sales-open-allocate-pt"
              onClick={() => onSubView({ kind: "allocate-pt" })}
            >
              Phân bổ tiền ứng trước ({unallocatedReceipts.length})
            </button>
          ) : null}
        </div>
      </section>

      <details
        className="drawer-section"
        open={pendingDraftVouchers.length > 0 || order.quotationCode !== null}
        data-testid="sales-linked-docs"
      >
        <summary className="drawer-section__title">
          Chứng từ liên quan ({vouchers.length + (order.quotationCode ? 1 : 0)})
        </summary>

        {order.quotationCode ? (
          <div className="sales-doc-row">
            <span>
              Xin giá nguồn: <strong>{order.quotationCode}</strong>
            </span>
            <Link to="/quotations" className="sales-inline-link">
              Mở Xin giá
            </Link>
          </div>
        ) : null}

        {order.state === "sale" ? (
          <div className="sales-doc-row" data-testid="sales-invoiced-row">
            <span>
              Hóa đơn GTGT:{" "}
              <strong>{order.invoiced ? "Đã xuất hóa đơn" : "Chưa xuất hóa đơn"}</strong>
            </span>
            {permissions.canToggleInvoiced ? (
              <Form method="post">
                <input type="hidden" name="intent" value="invoiced" />
                <input type="hidden" name="id" value={order.id} />
                <input type="hidden" name="orderId" value={order.id} />
                <input type="hidden" name="invoiced" value={order.invoiced ? "false" : "true"} />
                <button
                  type="submit"
                  className="button button--ghost"
                  data-testid="sales-toggle-invoiced"
                  disabled={pending}
                >
                  {order.invoiced ? "Bỏ đánh dấu" : "Đánh dấu đã xuất HĐ"}
                </button>
              </Form>
            ) : null}
          </div>
        ) : null}

        {vouchers.length === 0 ? (
          <p className="sales-hint">Chưa có phiếu thu gắn vào đơn này.</p>
        ) : (
          <ul className="sales-voucher-list">
            {vouchers.map((voucher) => {
              const canCancelDraftPt =
                voucher.state === "draft" &&
                (permissions.canApproveReceipt || voucher.createdBy === permissions.employeeId);
              const canUnlink =
                voucher.state === "posted" &&
                order.state === "draft" &&
                permissions.canUnlinkAllocation;
              return (
                <li
                  key={voucher.lineId}
                  className="sales-voucher-row"
                  data-testid={`sales-voucher-row-${voucher.code}`}
                >
                  <div className="sales-voucher-row__main">
                    <button
                      type="button"
                      className="sales-voucher-link"
                      onClick={() => onSubView({ kind: "voucher-view", voucher })}
                    >
                      {voucher.code}
                    </button>
                    <span className={`order-pill order-pill--pt-${voucher.state}`}>
                      {VOUCHER_STATE_LABEL[voucher.state]}
                    </span>
                    <span className="num">{formatAmount(voucher.allocatedAmount)}</span>
                  </div>
                  <div className="sales-voucher-row__actions">
                    {voucher.state === "draft" && permissions.canApproveReceipt ? (
                      <Form method="post">
                        <input type="hidden" name="intent" value="approve-pt" />
                        <input type="hidden" name="id" value={voucher.id} />
                        <input type="hidden" name="orderId" value={order.id} />
                        <button
                          type="submit"
                          className="button button--primary"
                          data-testid={`sales-pt-approve-${voucher.code}`}
                          disabled={pending}
                        >
                          Ghi sổ
                        </button>
                      </Form>
                    ) : null}
                    {canCancelDraftPt ? (
                      <Form method="post">
                        <input type="hidden" name="intent" value="cancel-pt" />
                        <input type="hidden" name="id" value={voucher.id} />
                        <input type="hidden" name="orderId" value={order.id} />
                        <input type="hidden" name="reason" value="Hủy phiếu thu nháp" />
                        <button
                          type="submit"
                          className="button button--ghost"
                          data-testid={`sales-pt-cancel-${voucher.code}`}
                          disabled={pending}
                        >
                          Hủy phiếu
                        </button>
                      </Form>
                    ) : null}
                    {canUnlink ? (
                      <Form method="post" className="sales-inline-form">
                        <input type="hidden" name="intent" value="unlink-pt" />
                        <input type="hidden" name="id" value={voucher.lineId} />
                        <input type="hidden" name="orderId" value={order.id} />
                        <input
                          type="text"
                          name="reason"
                          aria-label="Lý do gỡ phân bổ"
                          placeholder="Lý do gỡ"
                          className="field__input"
                          value={reasonText}
                          onChange={(event) => setReasonText(event.target.value)}
                        />
                        <button
                          type="submit"
                          className="button button--ghost"
                          data-testid={`sales-pt-unlink-${voucher.code}`}
                          disabled={pending}
                        >
                          Gỡ phân bổ
                        </button>
                      </Form>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="sales-hint">
          Thanh toán: {PAYMENT_LABEL[order.paymentMode]}
          {order.requiredDeposit !== null
            ? ` · Mức cọc Gate 1: ${formatAmount(order.requiredDeposit)}`
            : ""}
        </p>
      </details>
    </>
  );
}
