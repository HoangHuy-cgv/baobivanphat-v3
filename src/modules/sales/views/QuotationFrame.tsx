import { useId, useRef, useState } from "react";
import { Form, Link, useNavigation } from "react-router";

import {
  ChangeLog,
  Drawer,
  Pagination,
  SearchField,
  getPageItems,
  readJson,
  useFitPagination,
  type ChangeRecord,
} from "../../platform/public.ts";
import { allowsDecimalQuantity } from "../model/order.ts";
import type { QuotationView } from "../model/quotation.ts";
import { QuotationFormDrawer } from "./QuotationFormDrawer.tsx";
import { formatAmount, frameAlert, orderDateLabel } from "./frame.ts";
import {
  GROUP_LABEL,
  GROUP_UNIT,
  PRINT_TYPE_LABEL,
  QUOTATION_STATE_LABEL,
  SALES_ERROR_LABEL,
} from "./labels.ts";
import {
  QUOTATION_TABS,
  emptyQuoteDraft,
  formatQuoteSpecSummary,
  placeQuotation,
  projectQuotations,
  quoteDraftFromView,
  quoteQtyLabel,
  type QuoteDraft,
  type QuotationTab,
} from "./quotation-frame.ts";
import type { SalesActionData } from "./sales-action.ts";
import { decodeOrderHistory, type OptionCustomer, type OptionProduct } from "./sales-decode.ts";
import "./sales.css";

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

  const [priceInputs, setPriceInputs] = useState<
    Record<string, { unitPrice: string; moq: string }>
  >({});
  const [cylQtyInput, setCylQtyInput] = useState("");
  const [cylPriceInput, setCylPriceInput] = useState("");
  const [plateFeeInput, setPlateFeeInput] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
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
      } else if (actionData.intent === "convert-quote") {
        setTab("history");
      }
      if (actionData.history && drawer.kind === "view") {
        setHistoryState({ quoteId: drawer.quoteId, entries: actionData.history });
      }
    }
  }

  async function openView(quote: QuotationView) {
    seqRef.current += 1;
    const token = seqRef.current;
    setDrawer({ kind: "view", quoteId: quote.id });
    setRejectOpen(false);
    setRejectReason("");
    setConvertBrand(quote.brand ?? "");
    const initialQty: Record<string, string> = {};
    const initialPricing: Record<string, { unitPrice: string; moq: string }> = {};
    for (const line of quote.lines) {
      const minQty = line.moq ?? line.quantity;
      initialQty[line.id] = String(Math.max(line.quantity, minQty));
      initialPricing[line.id] = {
        unitPrice: line.unitPrice ? String(line.unitPrice) : "",
        moq: String(line.moq ?? line.quantity),
      };
    }
    setConvertQty(initialQty);
    setPriceInputs(initialPricing);
    setCylQtyInput(String(quote.colorCount ?? 1));
    setCylPriceInput(quote.cylinderUnitPrice > 0 ? String(quote.cylinderUnitPrice) : "");
    setPlateFeeInput(quote.plateFee > 0 ? String(quote.plateFee) : "");
    setHistoryState(null);
    try {
      const response = await fetch(`/api/sales/quotations/${quote.id}/history`, {
        credentials: "include",
      });
      if (!response.ok || seqRef.current !== token) return;
      const body = await readJson(response, decodeOrderHistory);
      const merged = [
        ...body.history,
        ...body.lines.flatMap((entry) =>
          entry.history.map((row) => ({ ...row, field: `Dòng · ${row.field}` })),
        ),
      ];
      if (seqRef.current === token) setHistoryState({ quoteId: quote.id, entries: merged });
    } catch {
      // Transient history failure keeps view functional.
    }
  }

  const allowCreate = actions.includes("create_or_edit_quotation");
  const allowPriceOrReject = actions.includes("price_or_reject_quotation");
  const allowDeclineOrCancel = actions.includes("decline_or_cancel_quotation");
  const allowConvert = actions.includes("convert_quotation");

  const allRows = projectQuotations(quotations, query);
  const rows = allRows.filter((row) => row.tab === tab);
  const counts: Record<QuotationTab, number> = {
    pending_price: allRows.filter((r) => r.tab === "pending_price").length,
    priced: allRows.filter((r) => r.tab === "priced").length,
    history: allRows.filter((r) => r.tab === "history").length,
  };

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
  const activeAlert =
    actionData && actionData.status >= 400 && actionData.error
      ? actionData.error in SALES_ERROR_LABEL
        ? SALES_ERROR_LABEL[actionData.error as keyof typeof SALES_ERROR_LABEL]
        : `Lỗi thao tác (${actionData.error}).`
      : null;

  function buildPricePayload(quote: QuotationView): string {
    return JSON.stringify({
      lines: quote.lines.map((line) => ({
        lineId: line.id,
        unitPrice: Number(priceInputs[line.id]?.unitPrice ?? 0),
        moq: Number(priceInputs[line.id]?.moq ?? line.quantity),
      })),
      ...(quote.printType === "rotogravure" && quote.hasCylinder === false
        ? {
            cylinderQuantity: Number(cylQtyInput || quote.colorCount || 1),
            cylinderUnitPrice: Number(cylPriceInput || 0),
          }
        : {}),
      ...(quote.printType === "offset" ? { plateFee: Number(plateFeeInput || 0) } : {}),
    });
  }

  function buildConvertPayload(quote: QuotationView): string {
    const quantities: Record<string, number> = {};
    for (const line of quote.lines) {
      quantities[line.id] = Number(convertQty[line.id] ?? line.quantity);
    }
    return JSON.stringify({
      brand: convertBrand.trim() || quote.brand || null,
      quantities,
    });
  }

  const activeHistory =
    activeQuote && historyState?.quoteId === activeQuote.id ? historyState.entries : [];
  const activeCustomer = activeQuote
    ? customers.find((c) => c.id === activeQuote.customer.id) ?? null
    : null;
  const isBulkQuote =
    activeQuote !== null &&
    (activeQuote.productGroup === "tui_ngcs" || activeQuote.productGroup === "single_film_pouch");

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
            placeholder="Tìm khách hàng, thương hiệu, sản phẩm, mã"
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
          <table className="catalog-table" data-testid="quote-table">
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Khách hàng</th>
                <th>Nhóm hàng</th>
                <th>Kiểu in</th>
                <th className="num">Số dòng</th>
                <th>Hạn xin giá</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="catalog-table__empty">
                    Chưa có phiếu xin giá nào trong mục này.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={row.id}
                    className="catalog-table__row"
                    data-testid={`quote-row-${row.code}`}
                    onClick={() => {
                      const found = quotations.find((q) => q.id === row.id);
                      if (found) void openView(found);
                    }}
                    style={{ ["--row-pad-y" as string]: `${tab === "pending_price" ? 12 : padY}px` }}
                  >
                    <td>{row.dateLabel}</td>
                    <td>{row.customerName}</td>
                    <td>{row.groupLabel}</td>
                    <td>{row.printLabel}</td>
                    <td className="num">{row.lineCountLabel}</td>
                    <td>{row.expiresLabel}</td>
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
        isOpen={drawer.kind === "create" || drawer.kind === "edit"}
        title={drawer.kind === "edit" ? "Sửa phiếu xin giá" : "Tạo xin giá"}
        onClose={() => setDrawer({ kind: "closed" })}
      >
        <QuotationFormDrawer
          mode={drawer.kind === "edit" ? "edit" : "create"}
          draft={draft}
          customers={customers}
          products={products}
          alert={
            drawer.kind === "create"
              ? frameAlert(actionData, { kind: "create" })
              : activeQuote
                ? frameAlert(actionData, { kind: "edit", orderId: activeQuote.id })
                : null
          }
          pending={pending}
          onDraft={setDraft}
          onCancel={() => {
            if (drawer.kind === "edit" && activeQuote) {
              setDrawer({ kind: "view", quoteId: activeQuote.id });
            } else {
              setDrawer({ kind: "closed" });
            }
          }}
        />
      </Drawer>

      <Drawer
        isOpen={drawer.kind === "view" && activeQuote !== null}
        title={activeQuote ? activeQuote.customer.name : ""}
        status={
          activeQuote ? (
            <div className="sales-drawer-status-bar">
              <span
                className={`order-pill order-pill--quote-${activeQuote.effectiveState}`}
                data-testid="quote-view-pill"
              >
                {QUOTATION_STATE_LABEL[activeQuote.effectiveState]}
              </span>
              <button
                type="button"
                className="sales-print"
                aria-label="In phiếu xin giá"
                onClick={() => window.print()}
              >
                In
              </button>
            </div>
          ) : undefined
        }
        onClose={() => setDrawer({ kind: "closed" })}
      >
        {activeQuote ? (
          <div className="drawer-view">
            <div className="drawer-view__body order-drawer">
              {activeAlert ? (
                <div role="alert" className="sales-alert" data-testid="quote-view-alert">
                  {activeAlert}
                </div>
              ) : null}

              {actionData?.intent === "convert-quote" &&
              actionData.status < 400 &&
              actionData.convertedOrderId ? (
                <div className="sales-alert sales-alert--ok" data-testid="quote-converted-banner">
                  Đã tạo đơn hàng nháp <strong>{actionData.convertedOrderCode}</strong>.{" "}
                  <Link
                    to={`/sales?open=${actionData.convertedOrderId}`}
                    data-testid="quote-open-converted-order"
                    className="sales-inline-link"
                  >
                    Mở đơn hàng →
                  </Link>
                </div>
              ) : null}

              {activeQuote.convertedOrderId && activeQuote.convertedOrderCode ? (
                <div className="sales-doc-row">
                  <span>
                    Đã chuyển đơn: <strong>{activeQuote.convertedOrderCode}</strong>
                  </span>
                  <Link
                    to={`/sales?open=${activeQuote.convertedOrderId}`}
                    className="sales-inline-link"
                  >
                    Mở đơn hàng →
                  </Link>
                </div>
              ) : null}

              {activeQuote.rejectionReason ? (
                <div className="sales-alert sales-alert--warn">
                  Lý do từ chối: {activeQuote.rejectionReason}
                </div>
              ) : null}

              <dl className="order-tool">
                <div>
                  <dt>Mã xin giá</dt>
                  <dd>{activeQuote.code}</dd>
                </div>
                <div>
                  <dt>Nhóm hàng</dt>
                  <dd>{GROUP_LABEL[activeQuote.productGroup]}</dd>
                </div>
                <div>
                  <dt>Kiểu in</dt>
                  <dd>{PRINT_TYPE_LABEL[activeQuote.printType]}</dd>
                </div>
                {activeQuote.brand ? (
                  <div>
                    <dt>Thương hiệu</dt>
                    <dd>{activeQuote.brand}</dd>
                  </div>
                ) : null}
                {activeQuote.printType === "rotogravure" ? (
                  <div>
                    <dt>Trục in</dt>
                    <dd>
                      {activeQuote.hasCylinder ? "Đã có trục" : "Chưa có trục"}
                      {activeQuote.colorCount ? ` · ${activeQuote.colorCount} màu` : ""}
                    </dd>
                  </div>
                ) : null}
                {activeQuote.expiresAt ? (
                  <div>
                    <dt>Hạn xin giá</dt>
                    <dd>{orderDateLabel(activeQuote.expiresAt)}</dd>
                  </div>
                ) : null}
                {activeQuote.toolAmount > 0 ? (
                  <div>
                    <dt>{activeQuote.printType === "offset" ? "Phí khuôn in" : "Chi phí trục in"}</dt>
                    <dd className="num">{formatAmount(activeQuote.toolAmount)}</dd>
                  </div>
                ) : null}
                {activeQuote.printType !== "no_print" && activeQuote.designFileKey ? (
                  <div>
                    <dt>Tệp mẫu</dt>
                    <dd>{activeQuote.designFileKey}</dd>
                  </div>
                ) : null}
              </dl>

              <table className="order-lines" data-testid="quote-view-lines">
                <thead>
                  <tr>
                    <th>Sản phẩm / Quy cách</th>
                    <th className="num">SL xin giá</th>
                    <th className="num">MOQ</th>
                    <th className="num">Đơn giá</th>
                  </tr>
                </thead>
                <tbody>
                  {activeQuote.lines.map((line) => (
                    <tr key={line.id}>
                      <td>
                        <div className="order-line__name">{line.productName}</div>
                        <div className="sales-hint">
                          {formatQuoteSpecSummary(line.spec, activeQuote.productGroup)}
                        </div>
                      </td>
                      <td className="num">
                        {quoteQtyLabel(line.quantity, activeQuote.productGroup)}
                      </td>
                      <td className="num">
                        {line.moq !== null
                          ? quoteQtyLabel(line.moq, activeQuote.productGroup)
                          : "—"}
                      </td>
                      <td className="num">
                        {line.unitPrice !== null ? formatAmount(line.unitPrice) : "Chờ giá"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {activeQuote.effectiveState === "pending_price" && allowPriceOrReject ? (
                <Form
                  method="post"
                  className="quote-line-card"
                  data-testid="quote-workshop-price-form"
                >
                  <input type="hidden" name="intent" value="price-quote" />
                  <input type="hidden" name="id" value={activeQuote.id} />
                  <input type="hidden" name="payload" value={buildPricePayload(activeQuote)} />
                  <h4 className="drawer-section__title">Báo giá xưởng</h4>

                  {activeQuote.lines.map((line, index) => (
                    <div key={line.id} className="quote-price-row">
                      <span>{line.productName}</span>
                      <label className="field">
                        <span className="field__label">Đơn giá (đ)</span>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          data-testid={`quote-price-input-${index}`}
                          className="field__input num"
                          value={priceInputs[line.id]?.unitPrice ?? ""}
                          onChange={(event) =>
                            setPriceInputs({
                              ...priceInputs,
                              [line.id]: {
                                unitPrice: event.target.value,
                                moq: priceInputs[line.id]?.moq ?? String(line.quantity),
                              },
                            })
                          }
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">
                          MOQ ({GROUP_UNIT[activeQuote.productGroup]})
                        </span>
                        <input
                          type="number"
                          min="0.000001"
                          step={allowsDecimalQuantity(activeQuote.productGroup) ? "any" : "1"}
                          data-testid={`quote-moq-input-${index}`}
                          className="field__input num"
                          value={priceInputs[line.id]?.moq ?? String(line.quantity)}
                          onChange={(event) =>
                            setPriceInputs({
                              ...priceInputs,
                              [line.id]: {
                                unitPrice: priceInputs[line.id]?.unitPrice ?? "",
                                moq: event.target.value,
                              },
                            })
                          }
                        />
                      </label>
                    </div>
                  ))}

                  {activeQuote.printType === "rotogravure" && activeQuote.hasCylinder === false ? (
                    <div className="order-pair">
                      <label className="field">
                        <span className="field__label">Số trục</span>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          data-testid="quote-price-cyl-qty"
                          className="field__input num"
                          value={cylQtyInput}
                          onChange={(event) => setCylQtyInput(event.target.value)}
                        />
                      </label>
                      <label className="field">
                        <span className="field__label">Đơn giá trục (đ)</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          data-testid="quote-price-cyl-unit"
                          className="field__input num"
                          value={cylPriceInput}
                          onChange={(event) => setCylPriceInput(event.target.value)}
                        />
                      </label>
                    </div>
                  ) : null}

                  {activeQuote.printType === "offset" ? (
                    <label className="field">
                      <span className="field__label">Phí khuôn in (đ)</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        data-testid="quote-price-plate-fee"
                        className="field__input num"
                        value={plateFeeInput}
                        onChange={(event) => setPlateFeeInput(event.target.value)}
                      />
                    </label>
                  ) : null}

                  <button
                    type="submit"
                    data-testid="quote-price-submit"
                    className="button button--primary"
                    disabled={pending}
                  >
                    Lưu xin giá
                  </button>
                </Form>
              ) : null}

              {activeQuote.effectiveState === "priced" && allowConvert ? (
                <Form method="post" className="quote-line-card" data-testid="quote-convert-form">
                  <input type="hidden" name="intent" value="convert-quote" />
                  <input type="hidden" name="id" value={activeQuote.id} />
                  <input type="hidden" name="payload" value={buildConvertPayload(activeQuote)} />
                  <h4 className="drawer-section__title">Chuyển thành đơn hàng</h4>

                  {isBulkQuote ? (
                    <label className="field">
                      <span className="field__label">Thương hiệu (bắt buộc cho hàng lẻ/lụa)</span>
                      <input
                        type="text"
                        data-testid="quote-convert-brand"
                        className="field__input"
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
                    </label>
                  ) : null}

                  {activeQuote.lines.map((line, index) => (
                    <div key={line.id} className="sales-doc-row">
                      <span>
                        {line.productName}{" "}
                        <span className="sales-hint">
                          (MOQ: {line.moq ?? line.quantity} {GROUP_UNIT[activeQuote.productGroup]})
                        </span>
                      </span>
                      <input
                        type="number"
                        min="0.000001"
                        step={allowsDecimalQuantity(activeQuote.productGroup) ? "any" : "1"}
                        data-testid={`quote-convert-qty-${index}`}
                        className="field__input num"
                        style={{ maxWidth: 140 }}
                        value={convertQty[line.id] ?? String(line.moq ?? line.quantity)}
                        onChange={(event) =>
                          setConvertQty({ ...convertQty, [line.id]: event.target.value })
                        }
                      />
                    </div>
                  ))}

                  <button
                    type="submit"
                    data-testid="quote-convert-submit"
                    className="button button--primary"
                    disabled={pending}
                  >
                    Chuyển thành đơn hàng
                  </button>
                </Form>
              ) : null}

              {rejectOpen ? (
                <Form method="post" className="sales-inline-form" data-testid="quote-reject-form">
                  <input type="hidden" name="intent" value="reject-quote" />
                  <input type="hidden" name="id" value={activeQuote.id} />
                  <input
                    type="text"
                    name="reason"
                    aria-label="Lý do từ chối"
                    data-testid="quote-reject-reason"
                    placeholder="Nhập lý do từ chối"
                    className="field__input"
                    value={rejectReason}
                    onChange={(event) => setRejectReason(event.target.value)}
                  />
                  <button
                    type="submit"
                    data-testid="quote-reject-submit"
                    className="button button--danger"
                    disabled={pending}
                  >
                    Xác nhận từ chối
                  </button>
                </Form>
              ) : null}

              <details className="drawer-section">
                <summary className="drawer-section__title">
                  Lịch sử sửa ({activeHistory.length})
                </summary>
                <ChangeLog history={activeHistory} />
              </details>
            </div>

            <div className="drawer-footer drawer-footer--between">
              <div className="drawer-footer__actions">
                {(activeQuote.effectiveState === "pending_price" ||
                  activeQuote.effectiveState === "priced") &&
                allowDeclineOrCancel ? (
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
                      Hủy phiếu
                    </button>
                  </Form>
                ) : null}
                {((activeQuote.effectiveState === "pending_price" && allowPriceOrReject) ||
                  (activeQuote.effectiveState === "priced" && allowDeclineOrCancel)) &&
                !rejectOpen ? (
                  <button
                    type="button"
                    data-testid="quote-reject-open"
                    className="button button--ghost"
                    onClick={() => setRejectOpen(true)}
                  >
                    Từ chối
                  </button>
                ) : null}
              </div>

              <div className="drawer-footer__actions">
                {activeQuote.effectiveState === "pending_price" && allowCreate ? (
                  <button
                    type="button"
                    data-testid="quote-edit-open"
                    className="button"
                    onClick={() => {
                      setDraft(quoteDraftFromView(activeQuote));
                      setDrawer({ kind: "edit", quoteId: activeQuote.id });
                    }}
                  >
                    Sửa
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
