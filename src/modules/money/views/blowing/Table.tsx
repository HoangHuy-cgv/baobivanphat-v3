import type { CSSProperties } from "react";

import { Pagination, useTablePage } from "../../../platform/public.ts";
import type { BlowingLine } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { accountLabel, categoryLabel, formatDong, formatMoneyDate, kindLabel } from "../labels.ts";

export function BlowingTable({
  month,
  months,
  totals,
  rows,
  onMonth,
  onOpen,
}: {
  month: string;
  months: readonly string[];
  totals: { revenue: number; expense: number; result: number; fund: number };
  rows: readonly BlowingLine[];
  onMonth: (month: string) => void;
  onOpen: (voucherId: string) => void;
}) {
  const page = useTablePage(rows.length, month);
  const visible = rows.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="money-blowing">
      <label className="field">
        Tháng
        <select
          className="field__input"
          aria-label="Tháng"
          data-testid="money-blowing-month"
          value={month}
          onChange={(event) => onMonth(event.target.value)}
        >
          {months.map((id) => (
            <option key={id} value={id}>
              {id}
            </option>
          ))}
        </select>
      </label>
      <div className="money-totals">
        <span>{`Doanh thu ${formatDong(totals.revenue)}`}</span>
        <span>{`Chi phí ${formatDong(totals.expense)}`}</span>
        <span>{`Kết quả tháng ${formatDong(totals.result)}`}</span>
        <span>{`Quỹ Máy thổi ${formatDong(totals.fund)}`}</span>
      </div>
      <div
        className="catalog-table-wrap"
        ref={page.wrapRef}
        style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
      >
        <table className="catalog-table" data-testid="money-blowing-table">
          <colgroup>
            <col style={{ width: "11%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "18%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "13%" }} />
            <col style={{ width: "33%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Ngày</th>
              <th>Loại</th>
              <th>{labelFor("field", "cash_category")}</th>
              <th className="num">{labelFor("field", "amount")}</th>
              <th>{labelFor("field", "account")}</th>
              <th>Nội dung</th>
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
                  data-testid="money-blowing-row"
                  onClick={() => onOpen(row.id)}
                >
                  <td>{formatMoneyDate(row.createdAt)}</td>
                  <td>{kindLabel(row.kind)}</td>
                  <td>{categoryLabel(row.category, row.kind)}</td>
                  <td className="num">{formatDong(row.amount)}</td>
                  <td>{accountLabel(row.account)}</td>
                  <td>{row.note ?? "—"}</td>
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
        testId="money-blowing-pagination"
      />
    </section>
  );
}
