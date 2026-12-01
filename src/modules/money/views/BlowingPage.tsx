import { useState } from "react";
import { useActionData, useLoaderData, useNavigation, useSearchParams } from "react-router";

import { ScreenRefusal } from "../../access/public.ts";
import { inSpan, TIME_SPAN_IDS, type TimeSpan } from "../../cash/public.ts";
import { labelFor } from "../../../labels/index.ts";
import { CatalogTable, SearchField } from "../../platform/public.ts";
import { composeContext } from "./commands.ts";
import { BlowingDrawer } from "./blowing/Drawer.tsx";
import { BlowingTable } from "./blowing/Table.tsx";
import { BlowingDocumentsTable, type BlowingDocTab } from "./blowing/DocumentsTable.tsx";
import { FilmSaleDrawer } from "./blowing/FilmSaleDrawer.tsx";
import { FilmTradeDrawer } from "./blowing/FilmTradeDrawer.tsx";
import {
  BlowingDocumentDrawer,
  CloseMonthForm,
  type BlowingDocumentKind,
} from "./blowing/DocumentForms.tsx";
import { ComposeForm } from "./compose/Form.tsx";
import { resolveBlowing, type ComposeDocument } from "./lens.ts";
import { formatDong, LEDGER_FILTERS, moneyErrorLabel, TIME_SPAN_LABEL } from "./labels.ts";
import { blowingAction, blowingLoader } from "./post.ts";

type BlowingPanel = BlowingDocumentKind | "close";

const PANELS = new Set<BlowingPanel>(["output", "sale", "purchase", "close"]);

const DOC_TABS: readonly { id: BlowingDocTab; label: string; testId: string }[] = [
  { id: "all", label: labelFor("time_span", "all"), testId: "blowing-doc-tab-all" },
  { id: "output", label: "Sản lượng", testId: "blowing-doc-tab-output" },
  { id: "sale", label: labelFor("action", "create_film_sale"), testId: "blowing-doc-tab-sale" },
  { id: "purchase", label: labelFor("action", "record_film_purchase"), testId: "blowing-doc-tab-purchase" },
];

type BlowingSurface = "cashbook" | "receivable" | "payable" | "result";

const CASH_KIND_FILTERS = [
  { id: "all" as const, label: labelFor("time_span", "all") },
  { id: "receive" as const, label: labelFor("cash_kind", "receive") },
  { id: "pay" as const, label: labelFor("cash_kind", "pay") },
];

export function BlowingCashPage() {
  return <BlowingPage mode="cash" />;
}

export function BlowingDocumentsPage() {
  return <BlowingPage mode="documents" />;
}

export default function BlowingPage({ mode = "cash" }: { mode?: "cash" | "documents" }) {
  const desk = useLoaderData<typeof blowingLoader>();
  const actionData = useActionData<typeof blowingAction>();
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  const [query, setQuery] = useState("");
  const [span, setSpan] = useState<TimeSpan>("all");
  const [surface, setSurface] = useState<BlowingSurface>("cashbook");
  const [kindFilter, setKindFilter] = useState<"all" | "receive" | "pay">("all");
  const [stateFilter, setStateFilter] = useState<(typeof LEDGER_FILTERS)[number]["id"]>("all");
  const [docTab, setDocTab] = useState<BlowingDocTab>("all");
  const [sellerFilter, setSellerFilter] = useState<"van_phat" | "tue_nhi" | null>(null);

  if (desk.screen === "refused") {
    return <ScreenRefusal screen="blowing" />;
  }

  const submitting = navigation.state !== "idle";
  const error = actionData && "error" in actionData ? actionData.error : null;
  const monthParam = params.get("month");
  const openId = params.get("open");
  const composeParam = params.get("compose") as ComposeDocument | null;
  const panelParam = params.get("panel") as BlowingPanel | null;
  const panel = panelParam !== null && PANELS.has(panelParam) ? panelParam : null;
  const saleId = params.get("sale");
  const tradeId = params.get("trade");
  const view = mode;

  const focus =
    composeParam !== null
      ? ({ mode: "compose", document: composeParam } as const)
      : openId !== null && openId !== ""
        ? ({ mode: "view", voucherId: openId } as const)
        : ({ mode: "shut" } as const);

  const resolved = resolveBlowing(
    desk,
    monthParam,
    new Date(),
    focus,
    desk.outputs.map((output) => output.month),
  );
  const visibleSales =
    sellerFilter === null
      ? resolved.sales
      : resolved.sales.filter((sale) => (sale.seller ?? sale.buyer) === sellerFilter);
  const visibleTrades =
    sellerFilter === null
      ? desk.trades
      : desk.trades.filter((trade) =>
          trade.seller === "blowing_machine"
            ? sellerFilter === "van_phat"
            : trade.partnerId !== null && sellerFilter === "tue_nhi",
        );
  const selectedSale = resolved.sales.find((sale) => sale.id === saleId);
  const selectedTrade = desk.trades.find((trade) => trade.id === tradeId);

  function updateParams(update: (next: URLSearchParams) => void): void {
    const next = new URLSearchParams(params);
    update(next);
    setParams(next);
  }

  function handleMonth(nextMonth: string): void {
    updateParams((next) => {
      next.set("month", nextMonth);
      next.delete("open");
      next.delete("compose");
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handleOpen(voucherId: string): void {
    updateParams((next) => {
      next.set("open", voucherId);
      next.delete("compose");
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handleOpenSale(id: string): void {
    updateParams((next) => {
      next.set("sale", id);
      next.delete("open");
      next.delete("compose");
      next.delete("panel");
      next.delete("trade");
    });
  }

  function handleOpenTrade(id: string): void {
    updateParams((next) => {
      next.set("trade", id);
      next.delete("open");
      next.delete("compose");
      next.delete("panel");
      next.delete("sale");
    });
  }

  function handleOpenCompose(): void {
    updateParams((next) => {
      next.set("compose", "receive");
      next.delete("open");
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handlePanel(nextPanel: BlowingPanel): void {
    updateParams((next) => {
      next.set("panel", nextPanel);
      next.delete("open");
      next.delete("compose");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handleCloseDrawer(): void {
    updateParams((next) => {
      next.delete("open");
      next.delete("compose");
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handleDocChange(doc: ComposeDocument): void {
    updateParams((next) => {
      next.set("compose", doc);
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  const now = new Date();
  const visibleCashRows = resolved.rows.filter((row) => {
    if (kindFilter !== "all" && row.kind !== kindFilter) return false;
    if (stateFilter !== "all" && row.state !== stateFilter) return false;
    if (!inSpan(row.createdAt, span, now)) return false;
    return true;
  });

  const vpShare = Math.ceil(resolved.totals.result / 2);
  const tnShare = resolved.totals.result - vpShare;

  const cards = [
    {
      id: "cashbook" as const,
      label: labelFor("money", "cashbook"),
      tone: "cashbook" as const,
      testId: "blowing-tab-cashbook",
      displayValue: formatDong(desk.board.blowing.fund),
    },
    {
      id: "receivable" as const,
      label: labelFor("money", "receivable"),
      tone: "receivable" as const,
      testId: "blowing-tab-receivable",
      displayValue: formatDong(desk.board.blowingReceivables.total),
    },
    {
      id: "payable" as const,
      label: labelFor("money", "payable"),
      tone: "payable" as const,
      testId: "blowing-tab-payable",
      displayValue: formatDong(desk.board.blowingPayables.total),
    },
    {
      id: "result" as const,
      label: labelFor("accounting_unit", "unit_result"),
      tone: "accounts" as const,
      testId: "blowing-tab-result",
      displayValue: formatDong(resolved.totals.result),
    },
  ];

  return (
    <main className={view === "documents" ? "page money-page money-page--docs" : "page money-page"} data-testid="blowing-page">
      {view === "cash" ? (
        <div className="money-filter">
          <div className="money-span" role="group" aria-label="Khoảng thời gian">
            {surface === "result" ? (
              <select
                className="money-month-select"
                data-testid="blowing-month"
                aria-label="Tháng"
                value={resolved.month}
                onChange={(event) => handleMonth(event.target.value)}
              >
                {resolved.months.map((month) => (
                  <option key={month} value={month}>
                    {month}
                  </option>
                ))}
              </select>
            ) : (
              TIME_SPAN_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="money-span__chip"
                  aria-pressed={span === id}
                  onClick={() => setSpan(id)}
                >
                  {TIME_SPAN_LABEL[id]}
                </button>
              ))
            )}
          </div>
          <div className="money-filter__tools">
            <SearchField
              testId="blowing-search"
              searchLabel="Tìm kiếm"
              placeholder="Tìm kiếm"
              query={query}
              onQuery={setQuery}
            />
            {surface === "cashbook" ? (
              <>
                <div className="seg-group" role="group" aria-label={labelFor("field", "cash_kind")}>
                  {CASH_KIND_FILTERS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="seg-btn"
                      aria-pressed={kindFilter === item.id}
                      onClick={() => setKindFilter(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="seg-group" role="group" aria-label={labelFor("field", "status")}>
                  {LEDGER_FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      className="seg-btn"
                      aria-pressed={stateFilter === filter.id}
                      onClick={() => setStateFilter(filter.id)}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            <button
              type="button"
              className="button button--primary"
              data-testid="blowing-open-compose"
              onClick={handleOpenCompose}
            >
              {labelFor("action", "create_voucher")}
            </button>
          </div>
        </div>
      ) : (
        <div className="catalog-toolbar">
          <div className="tabs" role="tablist" aria-label="Loại chứng từ">
            {DOC_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={docTab === item.id}
                data-testid={item.testId}
                className="tabs__tab"
                onClick={() => setDocTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="catalog-toolbar__actions">
            <SearchField
              testId="blowing-search"
              searchLabel="Tìm chứng từ"
              placeholder={labelFor("field", "search_hint")}
              query={query}
              onQuery={setQuery}
            />
            <button
              type="button"
              className="money-span__chip"
              data-testid="blowing-seller-all"
              aria-pressed={sellerFilter === null}
              onClick={() => setSellerFilter(null)}
            >
              Tất cả
            </button>
            <button
              type="button"
              className="money-span__chip"
              data-testid="blowing-seller-van-phat"
              aria-pressed={sellerFilter === "van_phat"}
              onClick={() => setSellerFilter(sellerFilter === "van_phat" ? null : "van_phat")}
            >
              Vạn Phát
            </button>
            <button
              type="button"
              className="money-span__chip"
              data-testid="blowing-seller-tue-nhi"
              aria-pressed={sellerFilter === "tue_nhi"}
              onClick={() => setSellerFilter(sellerFilter === "tue_nhi" ? null : "tue_nhi")}
            >
              Tuệ Nhi
            </button>
            <button
              type="button"
              className="button button--primary"
              data-testid="blowing-open-compose-doc"
              onClick={() => handlePanel(docTab === "purchase" ? "purchase" : docTab === "output" ? "output" : "sale")}
            >
              Tạo chứng từ
            </button>
          </div>
        </div>
      )}
      {view === "cash" ? (
        <div className="money-kpis" role="tablist" aria-label={labelFor("screen", "blowing")}>
          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              role="tab"
              className="money-kpi"
              data-tone={card.tone}
              aria-selected={surface === card.id}
              data-testid={card.testId}
              onClick={() => setSurface(card.id)}
            >
              <span className="money-kpi__label">{card.label}</span>
              <span className="money-kpi__value">{card.displayValue}</span>
            </button>
          ))}
        </div>
      ) : null}
      {error !== null && resolved.focus.mode === "shut" && panel === null && selectedSale === undefined ? (
        <p className="strip strip--danger" role="alert">
          {moneyErrorLabel(error)}
        </p>
      ) : null}
      {view === "cash" ? (
        surface === "cashbook" ? (
          <BlowingTable rows={visibleCashRows} query={query} month={resolved.month} onOpen={handleOpen} />
        ) : surface === "result" ? (
          <section className="catalog-section money-sheet" data-testid="blowing-result-panel">
            <CatalogTable
              testId="blowing-result-table"
              total={5 + desk.board.blowingInternalDebts.sellers.length}
              headers={[
                <th key="item">Hạng mục ({resolved.month})</th>,
                <th key="amount" className="num">{labelFor("field", "amount")}</th>,
                <th key="action" className="center">{labelFor("field", "status")}</th>,
              ]}
            >
              <tr className="catalog-table__row">
                <td>Doanh thu bán màng</td>
                <td className="num">{formatDong(resolved.totals.revenue)}</td>
                <td className="center">—</td>
              </tr>
              <tr className="catalog-table__row">
                <td>Chi phí vận hành</td>
                <td className="num">{formatDong(resolved.totals.expense)}</td>
                <td className="center">—</td>
              </tr>
              <tr className="catalog-table__row">
                <td>{labelFor("accounting_unit", "unit_result")}</td>
                <td className="num">{formatDong(resolved.totals.result)}</td>
                <td className="center">
                  <button
                    type="button"
                    className="button button--primary"
                    data-testid="blowing-open-close"
                    onClick={() => handlePanel("close")}
                  >
                    {labelFor("action", "close_blowing_month")}
                  </button>
                </td>
              </tr>
              <tr className="catalog-table__row">
                <td>Phần {labelFor("accounting_unit", "van_phat")} (50%)</td>
                <td className="num">{formatDong(vpShare)}</td>
                <td className="center">—</td>
              </tr>
              <tr className="catalog-table__row">
                <td>Phần {labelFor("film_sale_buyer", "tue_nhi")} (50%)</td>
                <td className="num">{formatDong(tnShare)}</td>
                <td className="center">—</td>
              </tr>
              {desk.board.blowingInternalDebts.sellers.map((entry) => (
                <tr key={entry.seller} className="catalog-table__row">
                  <td>
                    {labelFor("film_sale_buyer", entry.seller)} nợ Máy thổi
                  </td>
                  <td className="num">{formatDong(entry.total)}</td>
                  <td className="center">—</td>
                </tr>
              ))}
            </CatalogTable>
          </section>
        ) : surface === "receivable" ? (
          <section className="catalog-section money-sheet" data-testid="blowing-receivable-panel">
            <CatalogTable
              testId="blowing-receivable-table"
              total={desk.board.blowingReceivables.partners.length}
              headers={[
                <th key="partner">Khách hàng</th>,
                <th key="channel" className="center">Người bán</th>,
                <th key="billed" className="num">Đã bán</th>,
                <th key="paid" className="num">Đã thu</th>,
                <th key="left" className="num">Còn phải thu</th>,
              ]}
            >
              {desk.board.blowingReceivables.partners.map((partner) => (
                <tr key={`${partner.partnerId}-${partner.channel}`} className="catalog-table__row">
                  <td>
                    {partner.name} · {partner.code}
                  </td>
                  <td className="center">{labelFor("film_sale_buyer", partner.channel)}</td>
                  <td className="num">{formatDong(partner.totalBilled)}</td>
                  <td className="num">{formatDong(partner.totalPaid)}</td>
                  <td className="num">{formatDong(partner.receivable)}</td>
                </tr>
              ))}
            </CatalogTable>
          </section>
        ) : (
          <section className="catalog-section money-sheet" data-testid="blowing-payable-panel">
            <CatalogTable
              testId="blowing-payable-table"
              total={desk.board.blowingPayables.partners.length}
              headers={[
                <th key="partner">Nhà cung cấp</th>,
                <th key="billed" className="num">Đã mua</th>,
                <th key="paid" className="num">Đã trả</th>,
                <th key="left" className="num">Còn phải trả</th>,
              ]}
            >
              {desk.board.blowingPayables.partners.map((partner) => (
                <tr key={partner.partnerId} className="catalog-table__row">
                  <td>
                    {partner.name} · {partner.code}
                  </td>
                  <td className="num">{formatDong(partner.totalBilled)}</td>
                  <td className="num">{formatDong(partner.totalPaid)}</td>
                  <td className="num">{formatDong(partner.payable)}</td>
                </tr>
              ))}
            </CatalogTable>
          </section>
        )
      ) : (
        <BlowingDocumentsTable
          outputs={desk.outputs}
          sales={visibleSales}
          trades={visibleTrades}
          docTab={docTab}
          query={query}
          onOpenSale={handleOpenSale}
          onOpenTrade={handleOpenTrade}
        />
      )}
      {resolved.focus.mode === "view" ? (
        <BlowingDrawer
          key={resolved.focus.row.id}
          focus={resolved.focus}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {resolved.focus.mode === "compose" ? (
        <ComposeForm
          document={resolved.focus.document}
          ctx={composeContext(desk)}
          submitting={submitting}
          error={error}
          defaultUnit="blowing_machine"
          onClose={handleCloseDrawer}
          onDocumentChange={handleDocChange}
        />
      ) : null}
      {selectedSale !== undefined && panel === null && resolved.focus.mode === "shut" ? (
        <FilmSaleDrawer
          key={selectedSale.id}
          sale={selectedSale}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {selectedTrade !== undefined && panel === null && resolved.focus.mode === "shut" ? (
        <FilmTradeDrawer
          key={selectedTrade.id}
          trade={selectedTrade}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {panel === "sale" || panel === "purchase" || panel === "output" ? (
        <BlowingDocumentDrawer
          kind={panel}
          materials={desk.materials}
          parties={desk.parties}
          submitting={submitting}
          error={error}
          onKindChange={(next) => handlePanel(next)}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {panel === "close" ? (
        <CloseMonthForm
          month={resolved.month}
          revenue={resolved.totals.revenue}
          cost={resolved.totals.expense}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
    </main>
  );
}
