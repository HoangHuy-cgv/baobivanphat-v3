import { CatalogTable, Pagination, SmartDate, useTablePage } from "../../../platform/public.ts";
import type { BlowingLine } from "../../../cash/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { accountLabel, categoryLabel, formatDong, stateLabel } from "../labels.ts";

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
      <CatalogTable
        testId="blowing-table"
        wrapRef={page.wrapRef}
        padY={page.padY}
        total={filtered.length}
        headers={[
          <th scope="col" key="date">{labelFor("field", "date")}</th>,
          <th scope="col" key="note">Nội dung</th>,
          <th scope="col" key="cash-category">{labelFor("field", "cash_category")}</th>,
          <th scope="col" key="receive" className="num">{labelFor("cash_kind", "receive")}</th>,
          <th scope="col" key="pay" className="num">{labelFor("cash_kind", "pay")}</th>,
          <th scope="col" key="account">{labelFor("field", "account")}</th>,
          <th scope="col" key="status">{labelFor("field", "status")}</th>,
        ]}
        colgroup={
          <colgroup>
            <col style={{ width: "11%" }} />
            <col style={{ width: "24%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
        }
      >
        {visible.map((row) => (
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
            <td>
              <span className={`money-status money-status--${row.state}`}>{stateLabel(row.state)}</span>
            </td>
          </tr>
        ))}
      </CatalogTable>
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
