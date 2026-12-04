import { useState } from "react";
import {
  useLoaderData,
  useNavigation,
  useRevalidator,
  useSearchParams,
  type LoaderFunctionArgs,
} from "react-router";

import { labelFor } from "../../../labels/index.ts";
import { readScreenMe, ScreenRefusal } from "../../access/public.ts";
import {
  apiFetch,
  CatalogTable,
  Pagination,
  readJson,
  SearchField,
  tryReadJson,
  useTablePage,
} from "../../platform/public.ts";
import { member } from "../../supply/public.ts";
import {
  INVENTORY_PERIODS,
  STOCK_GROUPS,
  type InventoryPeriod,
  type StockGroup,
  type StockStatus,
} from "../model/inventory.ts";
import { DeliveryPanel } from "./DeliveryPanel.tsx";
import { ScrapSalePanel } from "./ScrapSalePanel.tsx";
import { StockCardDrawer, stockErrorLabel } from "./StockCardDrawer.tsx";
import type { DeliveryBoard, ScrapSaleView, StockBalanceRow, StockBalanceView, StockCardView } from "./shapes.ts";

export type InventoryView = "stock" | "delivery";

export type InventoryLoaderData =
  | { allowed: false }
  | {
      allowed: true;
      canAdjust: boolean;
      canSellScrap: boolean;
      balance: StockBalanceView;
      board: DeliveryBoard | null;
      card: StockCardView | null;
      cardError: string | null;
      scrapSales: ScrapSaleView[];
    };

function readView(params: URLSearchParams): InventoryView {
  return params.get("view") === "delivery" ? "delivery" : "stock";
}

function readPeriod(params: URLSearchParams): InventoryPeriod {
  const value = params.get("period");
  return member(INVENTORY_PERIODS, value) ? value : "month";
}

function readGroup(params: URLSearchParams): StockGroup {
  const value = params.get("group");
  return member(STOCK_GROUPS, value) ? value : "material";
}

/** Tabs on Kho Van Phat: the six reporting groups. `material` stays an API alias only, not a tab. */
export const STOCK_TABS: readonly StockGroup[] = [
  "printed_film",
  "plain_film",
  "supplies",
  "scrap",
  "pouch_ngcs",
  "blowing_machine",
];

export async function inventoryLoader({ request }: LoaderFunctionArgs): Promise<InventoryLoaderData> {
  const me = await readScreenMe("inventory");
  if (me === null) return { allowed: false };

  const url = new URL(request.url);
  const query = new URLSearchParams({
    period: readPeriod(url.searchParams),
    group: readGroup(url.searchParams),
  });
  const search = (url.searchParams.get("search") ?? "").trim();
  if (search !== "") query.set("search", search);

  const response = await apiFetch(`/api/inventory/stock-balance?${query.toString()}`);
  if (!response.ok) return { allowed: false };
  const balance = await readJson<StockBalanceView>(response);
  const view = readView(url.searchParams);
  let board: DeliveryBoard | null = null;
  if (view === "delivery") {
    const boardResponse = await apiFetch("/api/inventory/deliveries");
    if (boardResponse.ok) board = await readJson<DeliveryBoard>(boardResponse);
  }
  let card: StockCardView | null = null;
  let cardError: string | null = null;
  const cardId = (url.searchParams.get("card") ?? "").trim();
  if (cardId !== "") {
    const warehouse = url.searchParams.get("warehouse") ?? "van_phat";
    const cardResponse = await apiFetch(
      `/api/inventory/stock-card/${encodeURIComponent(cardId)}?warehouse=${encodeURIComponent(warehouse)}`,
    );
    if (cardResponse.ok) card = await readJson<StockCardView>(cardResponse);
    else {
      const body = await tryReadJson<{ error?: string }>(cardResponse);
      cardError = body?.error ?? "unknown_error";
    }
  }
  let scrapSales: ScrapSaleView[] = [];
  if (me.actions.includes("record_scrap_sale")) {
    const scrapResponse = await apiFetch("/api/inventory/scrap-sales");
    if (scrapResponse.ok) scrapSales = (await readJson<{ sales: ScrapSaleView[] }>(scrapResponse)).sales;
  }
  return {
    allowed: true,
    canAdjust: me.actions.includes("record_stock_adjustment"),
    canSellScrap: me.actions.includes("record_scrap_sale"),
    balance,
    board,
    card,
    cardError,
    scrapSales,
  };
}

function groupLabel(group: StockGroup): string {
  if (group === "blowing_machine") return labelFor("accounting_unit", "blowing_machine");
  if (group === "pouch_ngcs") return labelFor("product_group", "tui_ngcs");
  if (group === "material") return labelFor("accounting_unit", "van_phat");
  return labelFor("stock_group", group);
}

function statusTone(status: StockStatus): "success" | "warning" | "danger" {
  if (status === "in_stock") return "success";
  if (status === "low_stock") return "warning";
  return "danger";
}

function formatNumber(value: number | null): string {
  if (value === null) return "—";
  return new Intl.NumberFormat("vi-VN").format(value);
}

function formatValue(value: number | null): string {
  if (value === null) return "—";
  return `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

export default function InventoryPage() {
  const data = useLoaderData<typeof inventoryLoader>();
  const revalidator = useRevalidator();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const [card, setCard] = useState<StockCardView | null>(data.allowed ? data.card : null);
  const [cardError, setCardError] = useState<string | null>(data.allowed ? data.cardError : null);
  const [openingCardId, setOpeningCardId] = useState<string | null>(null);

  const period = readPeriod(params);
  const group = readGroup(params);
  const view = readView(params);
  const search = params.get("search") ?? "";
  const balance = data.allowed ? data.balance : null;
  const board = data.allowed ? data.board : null;
  const rows = balance?.rows ?? [];
  const page = useTablePage(rows.length, `${period}:${group}:${search}`);
  const visible = rows.slice(page.start, page.start + page.pageSize);
  const busy = navigation.state === "loading" || openingCardId !== null;

  function setView(next: { view?: InventoryView; period?: InventoryPeriod; group?: StockGroup; search?: string }) {
    const query = new URLSearchParams(params);
    const nextView = next.view ?? view;
    const nextPeriod = next.period ?? period;
    const nextGroup = next.group ?? group;
    const nextSearch = next.search ?? search;
    if (nextView === "stock") query.delete("view");
    else query.set("view", nextView);
    if (nextPeriod === "month") query.delete("period");
    else query.set("period", nextPeriod);
    if (nextGroup === "material") query.delete("group");
    else query.set("group", nextGroup);
    if (nextSearch.trim() === "") query.delete("search");
    else query.set("search", nextSearch);
    setParams(query, { replace: true });
  }

  async function loadCard(row: StockBalanceRow) {
    setOpeningCardId(`${row.id}|${row.warehouse}`);
    setCardError(null);
    const query = new URLSearchParams({ warehouse: row.warehouse });
    const response = await apiFetch(`/api/inventory/stock-card/${encodeURIComponent(row.id)}?${query.toString()}`);
    if (!response.ok) {
      const body = await tryReadJson<{ error?: string }>(response);
      setCardError(body?.error ?? "unknown_error");
      setOpeningCardId(null);
      return;
    }
    const view = await readJson<StockCardView>(response);
    setCard(view);
    setOpeningCardId(null);
  }

  if (!data.allowed || balance === null) {
    return <ScreenRefusal screen="inventory" />;
  }

  async function refreshAfterAdjust(current: StockCardView) {
    revalidator.revalidate();
    const query = new URLSearchParams({ warehouse: current.warehouse });
    const response = await apiFetch(`/api/inventory/stock-card/${encodeURIComponent(current.item.id)}?${query.toString()}`);
    if (response.ok) setCard(await readJson<StockCardView>(response));
    setOpeningCardId(null);
  }

  return (
    <main className="page page--inventory" data-testid="inventory-page">
      <h1 className="page__title" data-testid="inventory-title">{labelFor("screen", "inventory")}</h1>
      <div className="catalog-toolbar">
        <div className="tabs" role="tablist" aria-label={labelFor("screen", "inventory")}>
          <button
            type="button"
            role="tab"
            className="tabs__tab"
            aria-selected={view === "stock"}
            data-testid="inventory-view-stock"
            onClick={() => setView({ view: "stock" })}
          >
            {labelFor("screen", "inventory")}
          </button>
          <button
            type="button"
            role="tab"
            className="tabs__tab"
            aria-selected={view === "delivery"}
            data-testid="inventory-view-delivery"
            onClick={() => setView({ view: "delivery" })}
          >
            {labelFor("screen", "delivery")}
          </button>
        </div>
        {view === "stock" ? (
          <div className="catalog-toolbar__actions">
            <div className="seg-group" role="group" aria-label={labelFor("field", "stock_period")}>
              {INVENTORY_PERIODS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="seg-btn"
                  aria-pressed={period === id}
                  data-testid={`inventory-period-${id}`}
                  onClick={() => setView({ period: id })}
                >
                  {labelFor("time_span", id)}
                </button>
              ))}
            </div>
            <SearchField
              testId="inventory-search"
              searchLabel={labelFor("field", "stock_search")}
              placeholder={labelFor("field", "stock_search")}
              query={search}
              onQuery={(value) => setView({ search: value })}
            />
          </div>
        ) : null}
      </div>
      {view === "stock" ? (
        <div className="tabs" role="tablist" aria-label={labelFor("field", "product_group")}>
          {STOCK_TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="tabs__tab"
              aria-selected={group === id}
              data-testid={`inventory-tab-${id}`}
              onClick={() => setView({ group: id })}
            >
              {groupLabel(id)}
            </button>
          ))}
        </div>
      ) : null}
      {cardError === null ? null : (
        <p className="strip strip--danger" role="alert" data-testid="inventory-card-error">
          {stockErrorLabel(cardError)}
        </p>
      )}
      {view === "delivery" ? (
        <DeliveryPanel
          board={board ?? { candidates: [], notes: [] }}
          onChanged={async () => {
            revalidator.revalidate();
          }}
        />
      ) : (
      <section className="catalog-section" aria-busy={busy}>
        <CatalogTable
          testId="inventory-table"
          wrapRef={page.wrapRef}
          padY={page.padY}
          total={rows.length}
          headers={[
            <th scope="col" key="stock-item">{labelFor("field", "stock_item")}</th>,
            <th scope="col" key="unit">{labelFor("field", "unit")}</th>,
            <th scope="col" key="opening-quantity" className="num">{labelFor("field", "opening_quantity")}</th>,
            <th scope="col" key="in-quantity" className="num">{labelFor("field", "in_quantity")}</th>,
            <th scope="col" key="out-quantity" className="num">{labelFor("field", "out_quantity")}</th>,
            <th scope="col" key="closing-quantity" className="num">{labelFor("field", "closing_quantity")}</th>,
            <th scope="col" key="incoming-quantity" className="num">{labelFor("field", "incoming_quantity")}</th>,
            <th scope="col" key="unit-price" className="num">{labelFor("field", "unit_price")}</th>,
            <th scope="col" key="closing-value" className="num">{labelFor("field", "closing_value")}</th>,
            <th scope="col" key="status" className="center">{labelFor("field", "status")}</th>,
          ]}
          colgroup={
            <colgroup>
              <col style={{ width: "23%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "9%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "8%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "6%" }} />
            </colgroup>
          }
        >
          {visible.map((row) => (
            <tr
              key={`${row.id}|${row.warehouse}`}
              className="catalog-table__row"
              data-testid={`inventory-row-${row.id}`}
              data-warehouse={row.warehouse}
              onClick={() => {
                void loadCard(row);
              }}
            >
              <td>{row.name}</td>
              <td>{labelFor("unit", row.unit)}</td>
              <td className="num">{formatNumber(row.openingQuantity)}</td>
              <td className="num">{formatNumber(row.inQuantity)}</td>
              <td className="num">{formatNumber(row.outQuantity)}</td>
              <td className="num">{formatNumber(row.closingQuantity)}</td>
              <td className="num">{row.incomingQuantity === 0 ? "—" : formatNumber(row.incomingQuantity)}</td>
              <td className="num">{formatValue(row.unitPrice)}</td>
              <td className="num">{formatValue(row.closingValue)}</td>
              <td className="center">
                <span className={`inventory-pill inventory-pill--${statusTone(row.status)}`}>
                  {labelFor("stock_status", row.status)}
                </span>
              </td>
            </tr>
          ))}
        </CatalogTable>
        <Pagination
          safePage={page.safePage}
          pageCount={page.pageCount}
          pageItems={page.pageItems}
          onPageChange={page.setPage}
          testId="inventory-pagination"
        />
      </section>
      )}
      {data.canSellScrap ? (
        <ScrapSalePanel
          sales={data.scrapSales}
          canSell={data.canSellScrap}
          onChanged={async () => {
            revalidator.revalidate();
          }}
        />
      ) : null}
      {card === null ? null : (
        <StockCardDrawer
          key={`${card.item.id}|${card.warehouse}`}
          card={card}
          bookQuantity={
            rows.find((row) => row.id === card.item.id && row.warehouse === card.warehouse)?.closingQuantity ??
            card.rows[0]?.runningBalance ??
            0
          }
          canAdjust={data.canAdjust}
          onClose={() => {
            setCard(null);
            setCardError(null);
          }}
          onAdjusted={() => refreshAfterAdjust(card)}
        />
      )}
    </main>
  );
}
