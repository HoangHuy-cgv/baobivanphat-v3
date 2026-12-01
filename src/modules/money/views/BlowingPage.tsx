import { useState } from "react";
import { useActionData, useLoaderData, useNavigation, useSearchParams } from "react-router";

import { ScreenRefusal } from "../../access/public.ts";
import { labelFor } from "../../../labels/index.ts";
import { SearchField } from "../../platform/public.ts";
import { composeContext } from "./commands.ts";
import { BlowingDrawer } from "./blowing/Drawer.tsx";
import { BlowingTable } from "./blowing/Table.tsx";
import { BlowingDocumentsTable } from "./blowing/DocumentsTable.tsx";
import { FilmSaleDrawer } from "./blowing/FilmSaleDrawer.tsx";
import { FilmTradeDrawer } from "./blowing/FilmTradeDrawer.tsx";
import { CloseMonthForm, ExpenseForm, FilmSaleForm, OutputForm } from "./blowing/DocumentForms.tsx";
import { FilmPurchaseForm } from "./blowing/FilmTradeForms.tsx";
import { ComposeForm } from "./compose/Form.tsx";
import { resolveBlowing, type ComposeDocument } from "./lens.ts";
import { formatDong, moneyErrorLabel } from "./labels.ts";
import { blowingAction, blowingLoader } from "./post.ts";

type BlowingPanel = "output" | "sale" | "purchase" | "expense" | "close";

const PANELS = new Set<BlowingPanel>(["output", "sale", "purchase", "expense", "close"]);

export default function BlowingPage() {
  const desk = useLoaderData<typeof blowingLoader>();
  const actionData = useActionData<typeof blowingAction>();
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  const [query, setQuery] = useState("");

  if (desk.screen === "refused") {
    return <ScreenRefusal screen="blowing" />;
  }

  const submitting = navigation.state !== "idle";
  const error = actionData && "error" in actionData ? actionData.error : null;
  const monthParam = params.get("month");
  const openId = params.get("open");
  const composeParam = params.get("compose") as ComposeDocument | null;
  const panelParam = params.get("panel") as BlowingPanel | null;
  const sellerParam = params.get("seller");
  const sellerFilter = sellerParam === "van_phat" || sellerParam === "tue_nhi" ? sellerParam : null;
  const panel = panelParam !== null && PANELS.has(panelParam) ? panelParam : null;
  const saleId = params.get("sale");
  const tradeId = params.get("trade");
  const view = params.get("view") === "documents" ? "documents" : "cash";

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
  const outputs = desk.outputs.filter((output) => output.month === resolved.month);
  const visibleSales =
    sellerFilter === null ? resolved.sales : resolved.sales.filter((sale) => (sale.seller ?? sale.buyer) === sellerFilter);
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

  function handleView(nextView: "cash" | "documents"): void {
    updateParams((next) => {
      if (nextView === "cash") next.delete("view");
      else next.set("view", "documents");
      next.delete("open");
      next.delete("compose");
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handleSeller(next: "van_phat" | "tue_nhi" | null): void {
    updateParams((params) => {
      if (next === null) params.delete("seller");
      else params.set("seller", next);
      params.delete("open");
      params.delete("sale");
      params.delete("trade");
    });
  }

  function handleOpen(voucherId: string): void {
    updateParams((next) => {
      next.set("open", voucherId);
      next.delete("view");
      next.delete("compose");
      next.delete("panel");
      next.delete("sale");
      next.delete("trade");
    });
  }

  function handleOpenSale(id: string): void {
    updateParams((next) => {
      next.set("view", "documents");
      next.set("sale", id);
      next.delete("open");
      next.delete("compose");
      next.delete("panel");
      next.delete("trade");
    });
  }

  function handleOpenTrade(id: string): void {
    updateParams((next) => {
      next.set("view", "documents");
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
      next.delete("view");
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

  return (
    <main className="page money-page" data-testid="blowing-page">
      <div className="money-filter">
        <div className="money-span">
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
          <button
            type="button"
            className="money-span__chip"
            data-testid="blowing-view-cash"
            aria-pressed={view === "cash"}
            onClick={() => handleView("cash")}
          >
            Sổ quỹ
          </button>
          <button
            type="button"
            className="money-span__chip"
            data-testid="blowing-view-documents"
            aria-pressed={view === "documents"}
            onClick={() => handleView("documents")}
          >
            Chứng từ
          </button>
          <button
            type="button"
            className="money-span__chip"
            data-testid="blowing-seller-all"
            aria-pressed={sellerFilter === null}
            onClick={() => handleSeller(null)}
          >
            Tất cả
          </button>
          <button
            type="button"
            className="money-span__chip"
            data-testid="blowing-seller-van-phat"
            aria-pressed={sellerFilter === "van_phat"}
            onClick={() => handleSeller(sellerFilter === "van_phat" ? null : "van_phat")}
          >
            Vạn Phát
          </button>
          <button
            type="button"
            className="money-span__chip"
            data-testid="blowing-seller-tue-nhi"
            aria-pressed={sellerFilter === "tue_nhi"}
            onClick={() => handleSeller(sellerFilter === "tue_nhi" ? null : "tue_nhi")}
          >
            Tuệ Nhi
          </button>
        </div>
        <div className="money-filter__tools">
          <SearchField
            testId="blowing-search"
            searchLabel="Tìm kiếm"
            placeholder="Tìm kiếm"
            query={query}
            onQuery={setQuery}
          />
          <button type="button" className="button button--primary" data-testid="blowing-open-compose" onClick={handleOpenCompose}>
            {labelFor("action", "create_voucher")}
          </button>
          <button type="button" className="button" data-testid="blowing-open-output" onClick={() => handlePanel("output")}>
            {labelFor("action", "record_blowing_output")}
          </button>
          <button type="button" className="button" data-testid="blowing-open-sale" onClick={() => handlePanel("sale")}>
            {labelFor("action", "create_film_sale")}
          </button>
          <button
            type="button"
            className="button"
            data-testid="blowing-open-purchase"
            onClick={() => handlePanel("purchase")}
          >
            {labelFor("action", "record_film_purchase")}
          </button>
          <button type="button" className="button" data-testid="blowing-open-expense" onClick={() => handlePanel("expense")}>
            {labelFor("action", "create_blowing_expense")}
          </button>
          <button type="button" className="button" data-testid="blowing-open-close" onClick={() => handlePanel("close")}>
            {labelFor("action", "close_blowing_month")}
          </button>
        </div>
      </div>
      <div className="money-kpis" role="region" aria-label={labelFor("screen", "blowing")}>
        <div className="money-kpi money-kpi--static" data-tone="receivable">
          <span className="money-kpi__label">Doanh thu</span>
          <span className="money-kpi__value">{formatDong(resolved.totals.revenue)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="payable">
          <span className="money-kpi__label">Chi phí</span>
          <span className="money-kpi__value">{formatDong(resolved.totals.expense)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="cashbook">
          <span className="money-kpi__label">{labelFor("accounting_unit", "unit_result")}</span>
          <span className="money-kpi__value">{formatDong(resolved.totals.result)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="accounts">
          <span className="money-kpi__label">{labelFor("accounting_unit", "blowing_fund")}</span>
          <span className="money-kpi__value">{formatDong(desk.board.blowing.fund)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="receivable">
          <span className="money-kpi__label">Người bán nợ Máy thổi</span>
          <span className="money-kpi__value">{formatDong(desk.board.blowingInternalDebts.total)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="payable">
          <span className="money-kpi__label">Khách hàng nợ người bán</span>
          <span className="money-kpi__value">{formatDong(desk.board.blowingReceivables.total)}</span>
        </div>
      </div>
      {desk.board.blowingInternalDebts.sellers.length === 0 ? null : (
        <div className="money-kpis" role="region" aria-label="Nợ hai tầng Máy thổi">
          {desk.board.blowingInternalDebts.sellers.map((entry) => (
            <div key={entry.seller} className="money-kpi money-kpi--static" data-tone="accounts">
              <span className="money-kpi__label">
                {labelFor("film_sale_buyer", entry.seller)} nợ Máy thổi
              </span>
              <span className="money-kpi__value">{formatDong(entry.total)}</span>
            </div>
          ))}
        </div>
      )}
      {error !== null && resolved.focus.mode === "shut" && panel === null && selectedSale === undefined ? (
        <p className="strip strip--danger" role="alert">
          {moneyErrorLabel(error)}
        </p>
      ) : null}
      {view === "cash" ? (
        <BlowingTable rows={resolved.rows} query={query} month={resolved.month} onOpen={handleOpen} />
      ) : (
        <BlowingDocumentsTable
          outputs={outputs}
          sales={visibleSales}
          trades={visibleTrades}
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
      {panel === "output" ? (
        <OutputForm materials={desk.materials} submitting={submitting} error={error} onClose={handleCloseDrawer} />
      ) : null}
      {panel === "sale" ? (
        <FilmSaleForm
          materials={desk.materials}
          parties={desk.parties}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {panel === "purchase" ? (
        <FilmPurchaseForm
          materials={desk.materials}
          parties={desk.parties}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {panel === "expense" ? (
        <ExpenseForm people={desk.people} submitting={submitting} error={error} onClose={handleCloseDrawer} />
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
