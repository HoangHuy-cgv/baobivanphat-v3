import type { CSSProperties } from "react";

import { Pagination, SmartDate, useTablePage } from "../../../platform/public.ts";
import type { PayableDocument, PayablePartner } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { formatDong, supplierKindLabel } from "../labels.ts";

function partnerInvoiceSummary(docs: readonly PayableDocument[]): { label: string; tone: "success" | "muted" | "none" } {
  if (docs.length === 0) return { label: "—", tone: "none" };
  const invoicedCount = docs.filter((doc) => doc.invoiced).length;
  if (invoicedCount === docs.length) {
    return { label: labelFor("invoice", "all_received"), tone: "success" };
  }
  const missing = docs.length - invoicedCount;
  return { label: `${labelFor("invoice", "not_received")} (${missing})`, tone: "muted" };
}

export function PayableTable({
  partners,
  query,
  openPartnerId,
  onToggle,
}: {
  partners: readonly PayablePartner[];
  query: string;
  openPartnerId: string | null;
  onToggle: (partnerId: string | null) => void;
}) {
  const page = useTablePage(partners.length, query);
  const visible = partners.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="money-payable">
      <div
        className="catalog-table-wrap"
        ref={page.wrapRef}
        style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="money-payable-table">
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
              <th>Đối tượng / Đơn mua</th>
              <th>Loại NCC / Giao hàng</th>
              <th className="num">Tổng phát sinh</th>
              <th className="num">{labelFor("money", "paid_amount")}</th>
              <th className="num">{labelFor("money", "payable")}</th>
              <th className="center">Hóa đơn</th>
            </tr>
          </thead>
          <tbody>
            {partners.length === 0 ? (
              <tr>
                <td colSpan={6} className="catalog-table__empty">
                  Chưa có chứng từ mua hàng hoặc gửi in
                </td>
              </tr>
            ) : (
              visible.flatMap((partner) => {
                const open = partner.partnerId === openPartnerId;
                const invoiceSummary = partnerInvoiceSummary(partner.documents);
                const parentRow = (
                  <tr
                    key={partner.partnerId}
                    className="catalog-table__row"
                    data-testid="money-payable-partner"
                    aria-expanded={open}
                    onClick={() => onToggle(open ? null : partner.partnerId)}
                  >
                    <td>
                      <span className="tree-caret" aria-hidden="true">
                        {open ? "▾" : "▸"}
                      </span>
                      {partner.name}
                    </td>
                    <td>{supplierKindLabel(partner.supplierKind)}</td>
                    <td className="num">{formatDong(partner.totalBilled)}</td>
                    <td className="num">{formatDong(partner.totalPaid)}</td>
                    <td className="num tone-danger">{formatDong(partner.payable)}</td>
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
                const childRows = partner.documents.map((doc) => (
                  <tr
                    key={doc.id}
                    className="catalog-table__child"
                    data-detail="true"
                    data-testid="money-payable-doc"
                  >
                    <td>
                      <span className="child-branch" aria-hidden="true">
                        ↳
                      </span>
                      <span className="child-date">{<SmartDate at={doc.createdAt} />}</span>
                      {doc.summary}
                    </td>
                    <td>
                      <span className={doc.received ? "tone-success" : "cell-muted"}>
                        {doc.received
                          ? labelFor("sales_order_state", "full")
                          : labelFor("sales_order_state", "not_full")}
                      </span>
                    </td>
                    <td className="num cell-muted">{formatDong(doc.amount)}</td>
                    <td className="num">{formatDong(doc.paid)}</td>
                    <td className="num tone-danger">{formatDong(doc.payable)}</td>
                    <td className="center">
                      <span className={doc.invoiced ? "tone-success" : "cell-muted"}>
                        {doc.invoiced
                          ? labelFor("invoice", "received")
                          : labelFor("invoice", "not_received")}
                      </span>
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
        testId="money-payable-pagination"
      />
    </section>
  );
}
