import type { CSSProperties } from "react";

import { Pagination, useTablePage } from "../../../platform/public.ts";
import type { ReceivableLine, ReceivableOrder, ReceivablePartner } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { formatDong, formatMoneyDate, paymentModeLabel } from "../labels.ts";

type Group = { partner: ReceivablePartner; orders: ReceivableOrder[] };

function groupsOf(lines: readonly ReceivableLine[]): Group[] {
  const groups: Group[] = [];
  for (const line of lines) {
    if (line.level === "partner") {
      groups.push({ partner: line.partner, orders: [] });
      continue;
    }
    const last = groups[groups.length - 1];
    if (last !== undefined && last.partner.partnerId === line.partnerId) {
      last.orders.push(line.order);
    }
  }
  return groups;
}

function partnerInvoiceSummary(orders: readonly ReceivableOrder[]): { label: string; tone: "success" | "muted" | "none" } {
  if (orders.length === 0) return { label: "—", tone: "none" };
  const invoicedCount = orders.filter((order) => order.invoiced).length;
  if (invoicedCount === orders.length) {
    return { label: labelFor("invoice", "all_issued"), tone: "success" };
  }
  const missing = orders.length - invoicedCount;
  return { label: `${labelFor("invoice", "not_issued")} (${missing})`, tone: "muted" };
}

export function ReceivableTable({
  lines,
  query,
  openPartnerId,
  togglingOrderId,
  onToggle,
  onToggleInvoice,
}: {
  lines: readonly ReceivableLine[];
  query: string;
  openPartnerId: string | null;
  togglingOrderId?: string | null;
  onToggle: (partnerId: string | null) => void;
  onToggleInvoice: (orderId: string, invoiced: boolean) => void;
}) {
  const groups = groupsOf(lines);
  const page = useTablePage(groups.length, query);
  const visible = groups.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="money-receivable">
      <div
        className="catalog-table-wrap"
        ref={page.wrapRef}
        style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="money-receivable-table">
          <colgroup>
            <col style={{ width: "28%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "13%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Đối tượng / Đơn hàng</th>
              <th>Chính sách / Giao hàng</th>
              <th className="num">Tổng phát sinh</th>
              <th className="num">{labelFor("money", "order_paid")}</th>
              <th className="num">{labelFor("money", "order_receivable")}</th>
              <th className="center">Hóa đơn</th>
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 ? (
              <tr>
                <td colSpan={6} className="catalog-table__empty">
                  Không có dữ liệu phù hợp
                </td>
              </tr>
            ) : (
              visible.flatMap((group) => {
                const partner = group.partner;
                const open = partner.partnerId === openPartnerId;
                const invoiceSummary = partnerInvoiceSummary(partner.orders);
                const parentRow = (
                  <tr
                    key={partner.partnerId}
                    className="catalog-table__row"
                    data-partner={partner.partnerId}
                    data-testid="money-receivable-partner"
                    aria-expanded={open}
                    onClick={() => onToggle(open ? null : partner.partnerId)}
                  >
                    <td>
                      <span className="tree-caret" aria-hidden="true">
                        {open ? "▾" : "▸"}
                      </span>
                      {partner.name}
                    </td>
                    <td>{paymentModeLabel(partner.paymentMode)}</td>
                    <td className="num">{formatDong(partner.totalBilled)}</td>
                    <td className="num tone-success">{formatDong(partner.totalPaid)}</td>
                    <td className="num tone-primary">{formatDong(partner.receivable)}</td>
                    <td className="center">
                      {invoiceSummary.tone === "success" ? (
                        <span className="tone-success">{invoiceSummary.label}</span>
                      ) : invoiceSummary.tone === "muted" ? (
                        <span className="cell-muted">{invoiceSummary.label}</span>
                      ) : (
                        <span className="cell-faint">—</span>
                      )}
                    </td>
                  </tr>
                );
                if (!open) return [parentRow];
                const childRows = partner.orders.map((order) => (
                  <tr
                    key={order.id}
                    className="catalog-table__child"
                    data-detail="true"
                    data-testid="money-receivable-order"
                  >
                    <td>
                      <span className="child-branch" aria-hidden="true">
                        ↳
                      </span>
                      <span className="child-date">{formatMoneyDate(order.createdAt)}</span>
                      {order.summary}
                    </td>
                    <td>
                      <span className={order.delivered ? "tone-success" : "cell-muted"}>
                        {order.delivered
                          ? labelFor("sales_order_state", "full")
                          : labelFor("sales_order_state", "not_full")}
                      </span>
                    </td>
                    <td className="num cell-muted">{formatDong(order.amountToCollect)}</td>
                    <td className="num tone-success">{formatDong(order.paid)}</td>
                    <td className="num tone-primary">{formatDong(order.receivable)}</td>
                    <td className="center">
                      <button
                        type="button"
                        role="checkbox"
                        className="invoice-toggle"
                        aria-checked={order.invoiced}
                        data-testid={`order-invoice-${order.id}`}
                        disabled={togglingOrderId === order.id}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleInvoice(order.id, !order.invoiced);
                        }}
                      >
                        <span className="invoice-box" aria-hidden="true">
                          {order.invoiced ? "✓" : ""}
                        </span>
                        <span>
                          {order.invoiced
                            ? labelFor("invoice", "issued")
                            : labelFor("invoice", "not_issued")}
                        </span>
                      </button>
                    </td>
                  </tr>
                ));
                return [parentRow, ...childRows];
              })
            )}
          </tbody>
        </table>
      </div>
      <Pagination
        safePage={page.safePage}
        pageCount={page.pageCount}
        pageItems={page.pageItems}
        onPageChange={page.setPage}
        testId="money-receivable-pagination"
      />
    </section>
  );
}
