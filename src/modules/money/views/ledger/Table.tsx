import type { CSSProperties } from "react";

import { Pagination, useTablePage } from "../../../platform/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { LedgerRow, VoucherKind } from "../../../cash/public.ts";
import { accountLabel, categoryLabel, formatDong, formatMoneyDate, ledgerSubject, stateLabel } from "../labels.ts";

export function LedgerTable({
  kind,
  rows,
  query,
  onOpen,
}: {
  kind: VoucherKind;
  rows: readonly LedgerRow[];
  query: string;
  onOpen: (voucherId: string) => void;
}) {
  const page = useTablePage(rows.length, query);
  const visible = rows.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="money-ledger">
      <div
        className="catalog-table-wrap"
        ref={page.wrapRef}
        style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="money-ledger-table">
          <colgroup>
            <col style={{ width: "11%" }} />
            <col style={{ width: "31%" }} />
            <col style={{ width: "19%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Ngày</th>
              <th>{kind === "receive" ? labelFor("entity", "partner") : "Đối tượng / Nội dung"}</th>
              <th>{labelFor("field", "cash_category")}</th>
              <th className="num">{labelFor("field", "amount")}</th>
              <th>{labelFor("field", "account")}</th>
              <th>{labelFor("field", "status")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="catalog-table__empty">
                  Không có dữ liệu phù hợp
                </td>
              </tr>
            ) : (
              visible.map((row) => (
                <tr
                  key={row.id}
                  className="catalog-table__row"
                  data-testid="money-ledger-row"
                  onClick={() => onOpen(row.id)}
                >
                  <td>{formatMoneyDate(row.createdAt)}</td>
                  <td>{ledgerSubject(row) || "—"}</td>
                  <td>{categoryLabel(row.category, row.kind)}</td>
                  <td className="num">{formatDong(row.amount)}</td>
                  <td>{accountLabel(row.account)}</td>
                  <td>{stateLabel(row.state)}</td>
                </tr>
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
        testId="money-ledger-pagination"
      />
    </section>
  );
}
