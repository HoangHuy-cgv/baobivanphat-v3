import { CatalogTable, Pagination, SmartDate, matchesQuery, useTablePage } from "../../../platform/public.ts";
import type { FilmSaleView, FilmTradeView } from "../../../cash/public.ts";
import type { BlowingOutputView } from "../../../inventory/public.ts";
import { labelFor } from "../../../../labels/index.ts";
import { formatDong } from "../labels.ts";

const QUANTITY = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6 });

type DocumentRow =
  | { kind: "output"; row: BlowingOutputView }
  | { kind: "sale"; row: FilmSaleView }
  | { kind: "trade"; row: FilmTradeView };

export function BlowingDocumentsTable({
  outputs,
  sales,
  trades,
  query,
  onOpenSale,
  onOpenTrade,
}: {
  outputs: readonly BlowingOutputView[];
  sales: readonly FilmSaleView[];
  trades: readonly FilmTradeView[];
  query: string;
  onOpenSale: (saleId: string) => void;
  onOpenTrade: (tradeId: string) => void;
}) {
  const rows: DocumentRow[] = [
    ...outputs.map((row) => ({ kind: "output" as const, row })),
    ...sales.map((row) => ({ kind: "sale" as const, row })),
    ...trades.map((row) => ({ kind: "trade" as const, row })),
  ].sort((left, right) => right.row.createdAt.localeCompare(left.row.createdAt));
  const filtered = rows.filter((entry) => {
    if (entry.kind === "output") {
      return matchesQuery(query, [entry.row.code, entry.row.materialName, entry.row.note]);
    }
    if (entry.kind === "sale") {
      return matchesQuery(query, [
        entry.row.code,
        entry.row.materialName,
        entry.row.partnerName,
        entry.row.note,
        labelFor("film_sale_buyer", entry.row.buyer),
      ]);
    }
    return matchesQuery(query, [
      entry.row.code,
      entry.row.materialName,
      entry.row.partnerName,
      entry.row.note,
      labelFor("film_purchase_seller", entry.row.seller),
    ]);
  });
  const page = useTablePage(filtered.length, `blowing-documents-${query}`);
  const visible = filtered.slice(page.start, page.start + page.pageSize);
  return (
    <section className="catalog-section money-sheet" data-testid="blowing-documents-wrap">
      <CatalogTable
        testId="blowing-documents-table"
        wrapRef={page.wrapRef}
        padY={page.padY}
        total={filtered.length}
        headers={[
          <th key="date">{labelFor("field", "date")}</th>,
          <th key="document">{labelFor("field", "document")}</th>,
          <th key="content">Nội dung</th>,
          <th key="quantity" className="num">{labelFor("field", "quantity")}</th>,
          <th key="price" className="num">{labelFor("field", "unit_price")}</th>,
          <th key="vat" className="num">{labelFor("field", "vat_amount")}</th>,
          <th key="total" className="num">{labelFor("field", "amount")}</th>,
        ]}
        colgroup={
          <colgroup>
            <col style={{ width: "11%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "25%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "12%" }} />
            <col style={{ width: "13%" }} />
          </colgroup>
        }
      >
        {visible.map((entry) => {
          if (entry.kind === "output") {
            const row = entry.row;
            return (
              <tr key={`output-${row.id}`} className="catalog-table__row" data-testid="blowing-output-row">
                <td>{<SmartDate at={row.createdAt} />}</td>
                <td>{row.code}</td>
                <td>{row.materialName}{row.note === null ? "" : ` · ${row.note}`}</td>
                <td className="num">{QUANTITY.format(row.quantity)} kg</td>
                <td className="cell-faint">—</td>
                <td className="cell-faint">—</td>
                <td className="cell-faint">—</td>
              </tr>
            );
          }
          if (entry.kind === "trade") {
            const row = entry.row;
            return (
              <tr
                key={`trade-${row.id}`}
                className="catalog-table__row"
                data-testid={row.kind === "purchase" ? "film-purchase-row" : "tue-nhi-sale-row"}
                data-trade-id={row.id}
                onClick={() => onOpenTrade(row.id)}
              >
                <td>{<SmartDate at={row.createdAt} />}</td>
                <td>{row.code}</td>
                <td>
                  {row.kind === "purchase"
                    ? labelFor("film_purchase_seller", row.seller)
                    : labelFor("entity", "customer")}
                  {row.partnerName === null ? "" : ` · ${row.partnerName}`}
                  {` · ${row.materialName}`}
                  {row.note === null ? "" : ` · ${row.note}`}
                  {row.state === "cancel" ? ` · ${labelFor("cash_voucher_state", "cancel")}` : ""}
                </td>
                <td className="num">{QUANTITY.format(row.quantity)} kg</td>
                <td className="num">{formatDong(row.unitPrice)}</td>
                <td className="num">{formatDong(row.vat)}</td>
                <td className="num">{formatDong(row.total)}</td>
              </tr>
            );
          }
          const row = entry.row;
          return (
            <tr
              key={`sale-${row.id}`}
              className="catalog-table__row"
              data-testid="blowing-sale-row"
              data-sale-id={row.id}
              onClick={() => onOpenSale(row.id)}
            >
              <td>{<SmartDate at={row.createdAt} />}</td>
              <td>{row.code}</td>
              <td>
                {labelFor("film_sale_buyer", row.buyer)}
                {row.partnerName === null ? "" : ` · ${row.partnerName}`}
                {` · ${row.materialName}`}
                {row.note === null ? "" : ` · ${row.note}`}
                {row.state === "cancel" ? ` · ${labelFor("cash_voucher_state", "cancel")}` : ""}
              </td>
              <td className="num">{QUANTITY.format(row.quantity)} kg</td>
              <td className="num">{formatDong(row.unitPrice)}</td>
              <td className="num">{formatDong(row.vat)}</td>
              <td className="num">{formatDong(row.total)}</td>
            </tr>
          );
        })}
      </CatalogTable>
      <Pagination
        safePage={page.safePage}
        pageCount={page.pageCount}
        pageItems={page.pageItems}
        onPageChange={page.setPage}
        testId="blowing-documents-pagination"
      />
    </section>
  );
}
