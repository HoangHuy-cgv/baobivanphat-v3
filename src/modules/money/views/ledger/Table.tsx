import type { CSSProperties } from "react";

import { Pagination, SmartDate, useTablePage } from "../../../platform/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import type { LedgerRow } from "../../../cash/public.ts";
import { accountLabel, categoryLabel, formatDong, ledgerSubject, stateLabel } from "../labels.ts";

export function LedgerTable({
  rows,
  query,
  onOpen,
}: {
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
            <col style={{ width: "25%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "10%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>{labelFor("field", "date")}</th>
              <th>Đối tượng / Nội dung</th>
              <th>{labelFor("field", "cash_category")}</th>
              <th className="num">{labelFor("cash_kind", "receive")}</th>
              <th className="num">{labelFor("cash_kind", "pay")}</th>
              <th>{labelFor("field", "account")}</th>
              <th className="center">{labelFor("field", "status")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="catalog-table__empty">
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
                  <td>{<SmartDate at={row.createdAt} />}</td>
                  <td>{ledgerSubject(row) || "—"}</td>
                  <td>{categoryLabel(row.category, row.kind)}</td>
                  <td className="num">
                    {row.kind === "receive" ? (
                      <span className="tone-primary">{formatDong(row.amount)}</span>
                    ) : (
                      <span className="cell-faint">—</span>
                    )}
                  </td>
                  <td className="num">
                    {row.kind === "pay" ? (
                      <span className="tone-danger">{formatDong(row.amount)}</span>
                    ) : (
                      <span className="cell-faint">—</span>
                    )}
                  </td>
                  <td>{accountLabel(row.account)}</td>
                  <td className="center">
                    <span className={`money-status money-status--${row.state}`}>
                      {stateLabel(row.state)}
                    </span>
                  </td>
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
