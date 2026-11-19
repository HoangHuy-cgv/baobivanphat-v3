import { useId, useRef, useState } from "react";
import { Form, Link, useNavigation } from "react-router";

import {
  apiFetch,
  ChangeLog,
  Drawer,
  Pagination,
  SearchField,
  getPageItems,
  readJson,
  SmartDate,
  useFitPagination,
  type ChangeRecord,
} from "../../platform/public.ts";
import { allowsDecimalQuantity } from "../model/order.ts";
import { labelFor } from "../../../labels/index.ts";
import type { QuotationView } from "../model/quotation.ts";
import { QuotationFormDrawer } from "./QuotationFormDrawer.tsx";
import {
  QuotationPriceBreakdown,
  QuotationPricingPanel,
  QuotationSpecCockpit,
  parseThousands,
  type PriceInputRow,
} from "./QuotationSpecCockpit.tsx";
import { formatAmount, frameAlert } from "./frame.ts";
import {
  GROUP_UNIT,
  QUOTATION_STATE_LABEL,
  SALES_ERROR_LABEL,
} from "./labels.ts";
import {
  QUOTATION_TABS,
  emptyQuoteDraft,
  isCustomQuoteGroup,
  projectQuotations,
  quoteDraftFromView,
  type QuoteDraft,
  type QuotationTab,
} from "./quotation-frame.ts";
import type { SalesActionData } from "./sales-action.ts";
import { decodeOrderHistory, type OptionCustomer, type OptionProduct } from "./sales-decode.ts";

type QuoteDrawer =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: "view"; quoteId: string }
  | { kind: "edit"; quoteId: string };

export function QuotationFrame({
  quotations,
  customers,
  products,
  actionData,
  actions,
}: {
  quotations: QuotationView[];
  customers: OptionCustomer[];
  products: OptionProduct[];
  actionData: SalesActionData | undefined;
  actions: string[];
}) {
  const brandListId = useId();
  const priceFormId = useId();
  const convertFormId = useId();
  const navigation = useNavigation();
  const pending = navigation.state !== "idle";

  const [tab, setTab] = useState<QuotationTab>("pending_price");
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState<QuoteDrawer>({ kind: "closed" });
  const [draft, setDraft] = useState<QuoteDraft>(() => emptyQuoteDraft());
  const [historyState, setHistoryState] = useState<{
    quoteId: string;
    entries: ChangeRecord[];
  } | null>(null);
  const [prevAction, setPrevAction] = useState<SalesActionData | undefined>(actionData);

  const [priceInputs, setPriceInputs] = useState<Record<string, PriceInputRow>>({});
  const [cylQtyInput, setCylQtyInput] = useState("");
  const [cylPriceInput, setCylPriceInput] = useState("");
  const [plateFeeInput, setPlateFeeInput] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertBrand, setConvertBrand] = useState("");
  const [convertQty, setConvertQty] = useState<Record<string, string>>({});
  const seqRef = useRef(0);

  if (actionData !== prevAction) {
    setPrevAction(actionData);
    if (actionData && actionData.status < 400 && !actionData.error) {
      if (actionData.intent === "create-quote" || actionData.intent === "update-quote") {
        setDrawer({ kind: "closed" });
        setDraft(emptyQuoteDraft());
      } else if (actionData.intent === "price-quote") {
        setTab("priced");
        setPriceInputs({});
        setCylQtyInput("");
        setCylPriceInput("");
        setPlateFeeInput("");
      } else if (actionData.intent === "reject-quote" || actionData.intent === "cancel-quote") {
        setTab("history");
        setRejectOpen(false);
        setRejectReason("");
        setConvertOpen(false);
      } else if (actionData.intent === "convert-quote") {
        setTab("history");
        setConvertOpen(false);
      }
      if (actionData.history && drawer.kind === "view") {
        setHistoryState({ quoteId: drawer.quoteId, entries: actionData.history });
      }
    }
  }

  const allowCreate = actions.includes("create_or_edit_quotation");
  const allowPriceOrReject = actions.includes("price_or_reject_quotation");
  const allowDeclineOrCancel = actions.includes("decline_or_cancel_quotation");
  const allowConvert = actions.includes("convert_quotation");

  async function openView(quoteId: string) {
    const seq = ++seqRef.current;
    setDrawer({ kind: "view", quoteId });
    setRejectOpen(false);
    setRejectReason("");
    setConvertOpen(false);
    const quote = quotations.find((entry) => entry.id === quoteId);
    setConvertBrand(quote?.brand ?? "");
    try {
      const res = await apiFetch(`/api/sales/quotations/${quoteId}/history`);
      if (!res.ok) return;
      const body = await readJson(res, decodeOrderHistory);
      if (seqRef.current !== seq) return;
      setHistoryState({ quoteId, entries: body.history });
    } catch (error) {
      console.warn("quotation history load failed", { quoteId, error });
      if (seqRef.current === seq) setHistoryState({ quoteId, entries: [] });
    }
  }

  const allRows = projectQuotations(quotations, query);
  const rows = allRows.filter((row) => row.tab === tab);
  const counts: Record<QuotationTab, number> = { pending_price: 0, priced: 0, history: 0 };
  for (const entry of allRows) counts[entry.tab] += 1;
  const fitting = tab !== "pending_price";
  const { wrapRef, pageSize, padY } = useFitPagination(fitting, `${tab}:${query}:${rows.length}`);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visibleRows = fitting ? rows.slice((safePage - 1) * pageSize, safePage * pageSize) : rows;

  const activeQuote =
    drawer.kind === "view" || drawer.kind === "edit"
      ? quotations.find((entry) => entry.id === drawer.quoteId) ?? null
      : null;
  const activeCustomer = activeQuote
    ? customers.find((entry) => entry.id === activeQuote.customer.id) ?? null
    : null;
  const activeHistory =
    activeQuote && historyState?.quoteId === activeQuote.id ? historyState.entries : [];
  const viewAlert =
    actionData && actionData.status >= 400 && actionData.error
      ? SALES_ERROR_LABEL[actionData.error as keyof typeof SALES_ERROR_LABEL] ??
        `Lỗi thao tác (${actionData.error})`
      : null;
  const formAlert = frameAlert(
    actionData,
    drawer.kind === "edit" ? { kind: "edit", orderId: drawer.quoteId } : { kind: "create" },
  );

  function buildPricePayload(quote: QuotationView): string {
    const isCustom = isCustomQuoteGroup(quote.productGroup);
    const first = quote.lines[0];
    const defaultUnitPrice = first ? parseThousands(priceInputs[first.id]?.unitPrice ?? "") : 0;
    const defaultMoq = first ? parseThousands(priceInputs[first.id]?.moq ?? String(first.quantity || 1000)) : 1000;

    const lines = quote.lines.map((line) => {
      const explicitPrice = priceInputs[line.id]?.unitPrice;
      const explicitMoq = priceInputs[line.id]?.moq;
      const priceNum =
        explicitPrice !== undefined && explicitPrice !== ""
          ? parseThousands(explicitPrice)
          : isCustom
            ? defaultUnitPrice
            : 0;
      const moqNum =
        explicitMoq !== undefined && explicitMoq !== ""
          ? parseThousands(explicitMoq)
          : isCustom
            ? defaultMoq || line.quantity || 1000
            : line.quantity || 1000;
      return {
        lineId: line.id,
        unitPrice: priceNum > 0 ? priceNum : "",
        moq: moqNum > 0 ? moqNum : line.quantity || 1000,
      };
    });
    return JSON.stringify({
      lines,
      ...(quote.printType === "rotogravure" && quote.hasCylinder === false
        ? {
            cylinderQuantity: cylQtyInput || quote.colorCount || 1,
            cylinderUnitPrice: parseThousands(cylPriceInput),
          }
        : {}),
      ...(quote.printType === "offset" ? { plateFee: parseThousands(plateFeeInput) } : {}),
    });
  }

  function buildConvertPayload(quote: QuotationView): string {
    const quantities: Record<string, number> = {};
    for (const line of quote.lines) {
      const raw = convertQty[line.id] ?? String(line.moq ?? line.quantity);
      quantities[line.id] = Number(raw);
    }
    return JSON.stringify({
      ...(quote.productGroup === "single_film_pouch" ? { brand: convertBrand } : {}),
      quantities,
    });
  }

  const isBulkQuote = activeQuote?.productGroup === "single_film_pouch";
  const leadProductName = activeQuote?.lines[0]?.productName ?? "";
  const brandSuffix = activeQuote?.brand ? ` - ${activeQuote.brand.trim()}` : "";
  const cleanTitle = leadProductName.endsWith(brandSuffix)
    ? leadProductName.slice(0, -brandSuffix.length)
    : leadProductName;
  const viewTitle = activeQuote
    ? convertOpen
      ? "Chuyển thành đơn hàng"
      : cleanTitle || activeQuote.customer.name
    : "";

  return (
    <div className="page page--sales">
      <div className="catalog-toolbar">
        <div className="tabs" role="tablist" aria-label="Trạng thái xin giá">
          {QUOTATION_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              data-testid={item.testId}
              className="tabs__tab"
              onClick={() => {
                setTab(item.id);
                setPage(1);
              }}
            >
              {item.label} ({counts[item.id]})
            </button>
          ))}
        </div>

        <div className="catalog-toolbar__actions">
          <SearchField
            testId="quote-search"
            searchLabel="Tìm phiếu xin giá"
            placeholder={labelFor("field", "search_hint")}
            query={query}
            onQuery={(next) => {
              setQuery(next);
              setPage(1);
            }}
          />
          {allowCreate ? (
            <button
              type="button"
              data-testid="quote-create-open"
              className="button button--primary"
              onClick={() => {
                setDraft(emptyQuoteDraft());
                setDrawer({ kind: "create" });
              }}
            >
              Tạo xin giá
            </button>
          ) : null}
        </div>
      </div>

      <section className="catalog-section">
        <div
          ref={fitting ? wrapRef : undefined}
          className={`catalog-table-wrap${tab === "pending_price" ? " table-wrap--scroll" : ""}`}
        >
          <table className="catalog-table" data-testid="quotations-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>{labelFor("entity", "customer")}</th>
                <th>Nhóm hàng</th>
                <th>{labelFor("field", "print_type")}</th>
                <th>{labelFor("entity", "product")}</th>
                <th>Hạn xin giá</th>
                <th>{labelFor("field", "status")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="catalog-table__empty">
                    Chưa có phiếu xin giá trong mục này.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={row.id}
                    className="catalog-table__row"
                    data-testid={`quote-row-${row.code}`}
                    onClick={() => {
                      void openView(row.id);
                    }}
                    style={{
                      ["--row-pad-y" as string]: `${tab === "pending_price" ? 12 : padY}px`,
                    }}
                  >
                    <td><SmartDate at={row.createdAt} /></td>
                    <td>{row.customerName}</td>
                    <td>{row.groupLabel}</td>
                    <td>{row.printLabel}</td>
                    <td>{row.lineCountLabel}</td>
                    <td>{row.expiresAt ? <SmartDate at={row.expiresAt} /> : "—"}</td>
                    <td>
                      <span className={`order-pill order-pill--quote-${row.state}`}>
                        {row.stateLabel}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {tab === "pending_price" ? null : (
          <Pagination
            safePage={safePage}
            pageCount={pageCount}
            pageItems={getPageItems(safePage, pageCount)}
            onPageChange={setPage}
            testId="quote-pagination"
          />
        )}
      </section>

      <Drawer
        isOpen={drawer.kind === "create"}
        title="Tạo xin giá"
        onClose={() => setDrawer({ kind: "closed" })}
      >
        <QuotationFormDrawer
          mode="create"
          draft={draft}
          customers={customers}
          products={products}
          alert={formAlert}
          pending={pending}
          onDraft={setDraft}
          onCancel={() => setDrawer({ kind: "closed" })}
        />
      </Drawer>

      <Drawer
        isOpen={drawer.kind === "edit" && activeQuote !== null}
        title={activeQuote ? `Sửa · ${cleanTitle || activeQuote.customer.name}` : "Sửa xin giá"}
        onClose={() => {
          if (activeQuote) setDrawer({ kind: "view", quoteId: activeQuote.id });
          else setDrawer({ kind: "closed" });
        }}
      >
        <QuotationFormDrawer
          mode="edit"
          draft={draft}
          customers={customers}
          products={products}
          alert={formAlert}
          pending={pending}
          onDraft={setDraft}
          onCancel={() => {
            if (activeQuote) setDrawer({ kind: "view", quoteId: activeQuote.id });
          }}
        />
      </Drawer>

      <Drawer
        isOpen={drawer.kind === "view" && activeQuote !== null}
        title={viewTitle}
        status={
          activeQuote && !convertOpen ? (
            <div className="sales-drawer-status-bar">
              <span
                className={`order-pill order-pill--quote-${activeQuote.effectiveState}`}
                data-testid="quote-view-pill"
              >
                {QUOTATION_STATE_LABEL[activeQuote.effectiveState]}
              </span>
              {activeQuote.effectiveState === "priced" || activeQuote.effectiveState === "converted" ? (
                <button
                  type="button"
                  className="sales-print"
                  aria-label="In phiếu xin giá"
                  title="In phiếu xin giá"
                  onClick={() => window.print()}
                >
                  In
                </button>
              ) : null}
            </div>
          ) : undefined
        }
        onClose={() => {
          setDrawer({ kind: "closed" });
          setConvertOpen(false);
          setRejectOpen(false);
        }}
      >
        {activeQuote ? (
          <div className="drawer-view">
            <div className="drawer-view__body order-drawer">
              {viewAlert ? (
                <div role="alert" className="sales-alert" data-testid="quote-view-alert">
                  {viewAlert}
                </div>
              ) : null}

              {activeQuote.convertedOrderId && activeQuote.convertedOrderCode ? (
                <div className="sales-alert sales-alert--ok" data-testid="quote-converted-banner">
                  Đã tạo đơn hàng {activeQuote.convertedOrderCode} ·{" "}
                  <Link
                    to={`/sales?open=${activeQuote.convertedOrderId}`}
                    className="sales-inline-link"
                    data-testid="quote-open-converted-order"
                  >
                    Mở {activeQuote.convertedOrderCode} →
                  </Link>
                </div>
              ) : null}

              {convertOpen && activeQuote.effectiveState === "priced" ? (
                <Form
                  id={convertFormId}
                  method="post"
                  className="quote-v1-stack"
                  data-testid="quote-convert-form"
                >
                  <input type="hidden" name="intent" value="convert-quote" />
                  <input type="hidden" name="id" value={activeQuote.id} />
                  <input type="hidden" name="payload" value={buildConvertPayload(activeQuote)} />

                  <div className="quote-cockpit">
                    <div className="quote-cockpit__row">
                      <span className="quote-cockpit__label">Tên hàng:</span>
                      <span className="quote-cockpit__value">
                        {activeQuote.lines.map((entry) => entry.productName).join(", ")}
                      </span>
                    </div>
                    <div className="quote-cockpit__row">
                      <span className="quote-cockpit__label">{labelFor("entity", "customer")}:</span>
                      <span className="quote-cockpit__value">{activeQuote.customer.name}</span>
                    </div>
                    {activeQuote.lines[0]?.unitPrice ? (
                      <div className="quote-cockpit__row">
                        <span className="quote-cockpit__label">Đơn giá:</span>
                        <span className="quote-cockpit__value num">
                          {formatAmount(activeQuote.lines[0].unitPrice)}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  {isBulkQuote ? (
                    <div className="quote-boxed-row">
                      <span className="quote-boxed-row__label">{labelFor("entity", "brand")}:</span>
                      <input
                        type="text"
                        aria-label="Thương hiệu đơn hàng"
                        data-testid="quote-convert-brand"
                        className="quote-boxed-row__input"
                        list={activeCustomer && activeCustomer.brands.length > 0 ? brandListId : undefined}
                        value={convertBrand}
                        onChange={(event) => setConvertBrand(event.target.value)}
                      />
                      {activeCustomer && activeCustomer.brands.length > 0 ? (
                        <datalist id={brandListId}>
                          {activeCustomer.brands.map((brand) => (
                            <option key={brand} value={brand} />
                          ))}
                        </datalist>
                      ) : null}
                    </div>
                  ) : null}

                  {activeQuote.lines.map((line, index) => (
                    <div key={line.id} className="quote-boxed-row">
                      <span className="quote-boxed-row__label">
                        {activeQuote.lines.length > 1 ? line.productName : "Số lượng đặt:"}
                      </span>
                      <input
                        type="number"
                        min={allowsDecimalQuantity(activeQuote.productGroup) ? "0.000001" : "1"}
                        step={allowsDecimalQuantity(activeQuote.productGroup) ? "any" : "1"}
                        aria-label={`Số lượng đặt ${line.productName}`}
                        data-testid={`quote-convert-qty-${index}`}
                        className="quote-boxed-row__input num"
                        placeholder={`MOQ ${line.moq ?? line.quantity}`}
                        value={convertQty[line.id] ?? String(line.moq ?? line.quantity)}
                        onChange={(event) =>
                          setConvertQty({ ...convertQty, [line.id]: event.target.value })
                        }
                      />
                      <span className="quote-boxed-row__unit">
                        {GROUP_UNIT[activeQuote.productGroup]}
                      </span>
                    </div>
                  ))}
                </Form>
              ) : (
                <>
                  <QuotationSpecCockpit
                    quote={activeQuote}
                    hideLines={activeQuote.effectiveState === "pending_price" && allowPriceOrReject}
                  />

                  {activeQuote.effectiveState === "pending_price" && allowPriceOrReject ? (
                    <QuotationPricingPanel
                      quote={activeQuote}
                      priceInputs={priceInputs}
                      cylQtyInput={cylQtyInput}
                      cylPriceInput={cylPriceInput}
                      plateFeeInput={plateFeeInput}
                      rejectOpen={rejectOpen}
                      rejectReason={rejectReason}
                      formId={priceFormId}
                      payload={buildPricePayload(activeQuote)}
                      onPriceChange={(lineId, patch) =>
                        setPriceInputs((prev) => ({
                          ...prev,
                          [lineId]: {
                            unitPrice: patch.unitPrice ?? prev[lineId]?.unitPrice ?? "",
                            moq: patch.moq ?? prev[lineId]?.moq ?? "",
                          },
                        }))
                      }
                      onCylQtyChange={setCylQtyInput}
                      onCylPriceChange={setCylPriceInput}
                      onPlateFeeChange={setPlateFeeInput}
                      onRejectReasonChange={setRejectReason}
                    />
                  ) : (
                    <QuotationPriceBreakdown quote={activeQuote} />
                  )}

                  {activeQuote.note ? (
                    <div className="quote-note-display">
                      <span className="sales-hint">Ghi chú: </span>
                      <span>{activeQuote.note}</span>
                    </div>
                  ) : null}

                  {rejectOpen && activeQuote.effectiveState === "priced" ? (
                    <div className="quote-boxed-row quote-boxed-row--danger">
                      <span className="quote-boxed-row__label">{labelFor("field", "rejection_reason")}:</span>
                      <input
                        type="text"
                        aria-label={labelFor("field", "rejection_reason")}
                        data-testid="quote-reject-reason"
                        className="quote-boxed-row__input"
                        placeholder="Nhập lý do khách từ chối..."
                        value={rejectReason}
                        onChange={(event) => setRejectReason(event.target.value)}
                      />
                    </div>
                  ) : null}

                  <details className="drawer-section">
                    <summary className="drawer-section__title">
                      Lịch sử sửa ({activeHistory.length})
                    </summary>
                    <ChangeLog history={activeHistory} />
                  </details>
                </>
              )}
            </div>

            {convertOpen && activeQuote.effectiveState === "priced" ? (
              <div className="drawer-footer drawer-footer--between">
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={pending}
                  onClick={() => setConvertOpen(false)}
                >
                  ← Quay lại
                </button>
                <button
                  type="submit"
                  form={convertFormId}
                  data-testid="quote-convert-submit"
                  className="button button--primary"
                  disabled={pending}
                >
                  ✓ Xác nhận chuyển đơn
                </button>
              </div>
            ) : (() => {
              const canCancelQuote =
                (activeQuote.effectiveState === "pending_price" ||
                  activeQuote.effectiveState === "priced") &&
                allowDeclineOrCancel;
              const canStartReject =
                ((activeQuote.effectiveState === "pending_price" && allowPriceOrReject) ||
                  (activeQuote.effectiveState === "priced" && allowDeclineOrCancel)) &&
                !rejectOpen;
              const hasLeft = canCancelQuote || canStartReject || rejectOpen;
              const canEditQuote = activeQuote.effectiveState === "pending_price" && allowCreate;
              const canPriceQuote =
                activeQuote.effectiveState === "pending_price" && allowPriceOrReject && !rejectOpen;
              const canConvertQuote =
                activeQuote.effectiveState === "priced" && allowConvert && !rejectOpen;
              const hasRight = canEditQuote || canPriceQuote || canConvertQuote;
              if (!hasLeft && !hasRight) return null;
              return (
                <div className="drawer-footer drawer-footer--between">
                  {hasLeft ? (
                    <div className="drawer-footer__left">
                      {canCancelQuote ? (
                        <Form method="post">
                          <input type="hidden" name="intent" value="cancel-quote" />
                          <input type="hidden" name="id" value={activeQuote.id} />
                          <input type="hidden" name="reason" value="Hủy phiếu xin giá" />
                          <button
                            type="submit"
                            data-testid="quote-cancel-btn"
                            className="button button--danger"
                            disabled={pending}
                          >
                            {labelFor("action", "cancel_voucher")}
                          </button>
                        </Form>
                      ) : null}

                      {canStartReject ? (
                        <button
                          type="button"
                          data-testid="quote-reject-open"
                          className="button button--ghost"
                          onClick={() => setRejectOpen(true)}
                        >
                          {labelFor("quotation_state", "rejected")}
                        </button>
                      ) : null}

                      {rejectOpen ? (
                        <>
                          <Form method="post">
                            <input type="hidden" name="intent" value="reject-quote" />
                            <input type="hidden" name="id" value={activeQuote.id} />
                            <input type="hidden" name="reason" value={rejectReason} />
                            <button
                              type="submit"
                              data-testid="quote-reject-submit"
                              className="button button--danger"
                              disabled={pending}
                            >
                              Xác nhận từ chối
                            </button>
                          </Form>
                          <button
                            type="button"
                            className="button button--ghost"
                            onClick={() => {
                              setRejectOpen(false);
                              setRejectReason("");
                            }}
                          >
                            Quay lại
                          </button>
                        </>
                      ) : null}
                    </div>
                  ) : null}

                  {hasRight ? (
                    <div className="drawer-footer__actions">
                      {canEditQuote ? (
                        <button
                          type="button"
                          data-testid="quote-edit-open"
                          className={
                            canPriceQuote ? "button button--secondary" : "button button--primary"
                          }
                          onClick={() => {
                            setDraft(quoteDraftFromView(activeQuote));
                            setDrawer({ kind: "edit", quoteId: activeQuote.id });
                          }}
                        >
                          Sửa
                        </button>
                      ) : null}

                      {canPriceQuote ? (
                        <button
                          type="submit"
                          form={priceFormId}
                          data-testid="quote-price-submit"
                          className="button button--primary"
                          disabled={pending}
                        >
                          ✓ Duyệt giá
                        </button>
                      ) : null}

                      {canConvertQuote ? (
                        <button
                          type="button"
                          data-testid="quote-convert-open"
                          className="button button--primary"
                          onClick={() => setConvertOpen(true)}
                        >
                          Chuyển thành đơn hàng →
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })()}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
