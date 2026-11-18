import type { CSSProperties } from "react";

import { Pagination, useTablePage } from "../../../platform/public.ts";
import type { ReceivableLine, ReceivableOrder, ReceivablePartner } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { formatDong, formatMoneyDate, orderStateLabel, roleLabel } from "../labels.ts";

type Group = { partner: ReceivablePartner; orders: ReceivableOrder[] };

function groupsOf(lines: readonly ReceivableLine[]): Group[] {
  const groups: Group[] = [];
  for (const line of lines) {
    if (line.level === "partner") {
      groups.push({ partner: line.partner, orders: [] });
      continue;
    }
    const last = groups[groups.length - 1];
    if (last !== undefined && last.partner.partnerId === line.partnerId) last.orders.push(line.order);
  }
  return groups;
}

export function ReceivableTable({
  lines,
  query,
  openPartnerId,
  onToggle,
}: {
  lines: readonly ReceivableLine[];
  query: string;
  openPartnerId: string | null;
  onToggle: (partnerId: string | null) => void;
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
            <col style={{ width: "34%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "15%" }} />
            <col style={{ width: "15%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>{labelFor("entity", "partner")}</th>
              <th>{labelFor("field", "role")}</th>
              <th className="num">Tổng phát sinh</th>
              <th className="num">{labelFor("money", "order_paid")}</th>
              <th className="num">{labelFor("money", "order_receivable")}</th>
            </tr>
          </thead>
          <tbody>
            {groups.length === 0 ? (
              <tr>
                <td colSpan={5} className="catalog-table__empty">
                  Không có dữ liệu phù hợp
                </td>
              </tr>
            ) : (
              visible.map((group) => (
                <PartnerRows
                  key={group.partner.partnerId}
                  group={group}
                  open={group.partner.partnerId === openPartnerId}
                  onToggle={onToggle}
                />
              ))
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

function PartnerRows({
  group,
  open,
  onToggle,
}: {
  group: Group;
  open: boolean;
  onToggle: (partnerId: string | null) => void;
}) {
  const partner = group.partner;
  return (
    <>
      <tr
        className="catalog-table__row"
        data-testid="money-receivable-partner"
        aria-expanded={open}
        onClick={() => onToggle(open ? null : partner.partnerId)}
      >
        <td>{partner.name}</td>
        <td>{roleLabel(partner.role)}</td>
        <td className="num">{formatDong(partner.totalBilled)}</td>
        <td className="num">{formatDong(partner.totalPaid)}</td>
        <td className="num">{formatDong(partner.receivable)}</td>
      </tr>
      {group.orders.length === 0 ? null : (
        <tr>
          <td colSpan={5}>
            <table className="catalog-table" data-testid="money-receivable-orders">
              <colgroup>
                <col style={{ width: "30%" }} />
                <col style={{ width: "25%" }} />
                <col style={{ width: "25%" }} />
                <col style={{ width: "20%" }} />
              </colgroup>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Ngày</th>
                  <th className="num">{labelFor("money", "order_receivable")}</th>
                  <th>{labelFor("field", "status")}</th>
                </tr>
              </thead>
              <tbody>
                {group.orders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.code}</td>
                    <td>{formatMoneyDate(order.createdAt)}</td>
                    <td className="num">{formatDong(order.receivable)}</td>
                    <td>{orderStateLabel(order.state)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}
