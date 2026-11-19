import type { CSSProperties } from "react";

import { Pagination, SmartDate, useTablePage } from "../../../platform/public.ts";
import type { BlowingLine } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { accountLabel, categoryLabel, formatDong } from "../labels.ts";

export function BlowingTable({
  rows,
  query,
  month,
  onOpen,
}: {
  rows: readonly BlowingLine[];
  query: string;
  month: string;
  onOpen: (voucherId: string) => void;
}) {
  const normalized = query.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (normalized === "") return true;
    const note = (row.note ?? "").toLowerCase();
    const category = categoryLabel(row.category, row.kind).toLowerCase();
    const account = accountLabel(row.account).toLowerCase();
    return note.includes(normalized) || category.includes(normalized) || account.includes(normalized);
  });
  const page = useTablePage(filtered.length, `${month}-${query}`);
  const visible = filtered.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="blowing-table-wrap">
      <div
        className="catalog-table-wrap"
        ref={page.wrapRef}
        style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="blowing-table">
          <colgroup>
            <col style={{ width: "12%" }} />
            <col style={{ width: "28%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>{labelFor("field", "date")}</th>
              <th>Nội dung</th>
              <th>{labelFor("field", "cash_category")}</th>
              <th className="num">{labelFor("cash_kind", "receive")}</th>
              <th className="num">{labelFor("cash_kind", "pay")}</th>
              <th>{labelFor("field", "account")}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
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
                  data-testid="blowing-row"
                  onClick={() => onOpen(row.id)}
                >
                  <td>{<SmartDate at={row.createdAt} />}</td>
                  <td>{row.note ?? "—"}</td>
                  <td>{categoryLabel(row.category, row.kind)}</td>
                  <td className="num">
                    {row.kind === "receive" && row.amount > 0 ? (
                      <span className="tone-primary">{formatDong(row.amount)}</span>
                    ) : (
                      <span className="cell-faint">—</span>
                    )}
                  </td>
                  <td className="num">
                    {row.kind === "pay" && row.amount > 0 ? (
                      <span className="tone-danger">{formatDong(row.amount)}</span>
                    ) : (
                      <span className="cell-faint">—</span>
                    )}
                  </td>
                  <td>{accountLabel(row.account)}</td>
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
        testId="blowing-pagination"
      />
    </section>
  );
}
