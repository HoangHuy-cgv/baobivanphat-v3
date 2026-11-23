import { useState, type CSSProperties } from "react";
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
import { StockCardDrawer, stockErrorLabel } from "./StockCardDrawer.tsx";
import { decodeStockBalance, decodeStockCard, type StockBalanceRow, type StockBalanceView, type StockCardView } from "./shapes.ts";

export type InventoryLoaderData =
  | { allowed: false }
  | { allowed: true; canAdjust: boolean; balance: StockBalanceView };

function readPeriod(params: URLSearchParams): InventoryPeriod {
  const value = params.get("period");
  return member(INVENTORY_PERIODS, value) ? value : "month";
}

function readGroup(params: URLSearchParams): StockGroup {
  const value = params.get("group");
  return member(STOCK_GROUPS, value) ? value : "material";
}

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
  const balance = await readJson(response, decodeStockBalance);
  return {
    allowed: true,
    canAdjust: me.actions.includes("record_stock_adjustment"),
    balance,
  };
}

function groupLabel(group: StockGroup): string {
  if (group === "blowing_machine") return labelFor("accounting_unit", "blowing_machine");
  if (group === "pouch_ngcs") return labelFor("product_group", "tui_ngcs");
  return labelFor("accounting_unit", "van_phat");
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
  const [card, setCard] = useState<StockCardView | null>(null);
  const [cardError, setCardError] = useState<string | null>(null);
  const [openingCardId, setOpeningCardId] = useState<string | null>(null);

  const period = readPeriod(params);
  const group = readGroup(params);
  const search = params.get("search") ?? "";
  const balance = data.allowed ? data.balance : null;
  const rows = balance?.rows ?? [];
  const page = useTablePage(rows.length, `${period}:${group}:${search}`);
  const visible = rows.slice(page.start, page.start + page.pageSize);
  const busy = navigation.state === "loading" || openingCardId !== null;

  function setView(next: { period?: InventoryPeriod; group?: StockGroup; search?: string }) {
    const query = new URLSearchParams(params);
    const nextPeriod = next.period ?? period;
    const nextGroup = next.group ?? group;
    const nextSearch = next.search ?? search;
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
      const body = await tryReadJson(response, (raw) => raw as { error?: string });
      setCardError(body?.error ?? "unknown_error");
      setOpeningCardId(null);
      return;
    }
    const view = await readJson(response, decodeStockCard);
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
    if (response.ok) setCard(await readJson(response, decodeStockCard));
    setOpeningCardId(null);
  }

  return (
    <main className="page page--inventory" data-testid="inventory-page">
      <div className="catalog-toolbar">
        <div className="tabs" role="tablist" aria-label={labelFor("screen", "inventory")}>
          {STOCK_GROUPS.map((id) => (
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
      </div>
      {cardError === null ? null : (
        <p className="strip strip--danger" role="alert">
          {stockErrorLabel(cardError)}
        </p>
      )}
      <section className="catalog-section" aria-busy={busy}>
        <div
          className="catalog-table-wrap"
          ref={page.wrapRef}
          style={{ "--row-pad": `${page.padY}px` } as CSSProperties}
        >
          <table className="catalog-table" data-testid="inventory-table">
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
            <thead>
              <tr>
                <th>{labelFor("field", "stock_item")}</th>
                <th>{labelFor("field", "unit")}</th>
                <th className="num">{labelFor("field", "opening_quantity")}</th>
                <th className="num">{labelFor("field", "in_quantity")}</th>
                <th className="num">{labelFor("field", "out_quantity")}</th>
                <th className="num">{labelFor("field", "closing_quantity")}</th>
                <th className="num">{labelFor("field", "incoming_quantity")}</th>
                <th className="num">{labelFor("field", "unit_price")}</th>
                <th className="num">{labelFor("field", "closing_value")}</th>
                <th className="center">{labelFor("field", "status")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="catalog-table__empty">
                    {labelFor("empty", "list")}
                  </td>
                </tr>
              ) : (
                visible.map((row) => (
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
          testId="inventory-pagination"
        />
      </section>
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
