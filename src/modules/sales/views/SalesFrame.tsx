import { Fragment, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Form, useNavigation } from "react-router";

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
import {
  lineGoods,
  type OrderLineView,
  type OrderType,
  type OrderView,
  type ProductGroup,
} from "../model/order.ts";
import { OrderActions } from "./OrderActions.tsx";
import { OrderEdit } from "./OrderEdit.tsx";
import {
  FACE_LABEL,
  SALES_TABS,
  canCreateOrder,
  createFormFields,
  createLineAmount,
  createPreview,
  draftFromOrder,
  drawerMoney,
  emptyDraft,
  frameAlert,
  placeOrder,
  projectOrders,
  quantityLabel,
  type CreateDraft,
  type CreateLine,
  type EditDraft,
  type FrameAlert,
  type FrameDrawer,
  type OrderRowView,
} from "./frame.ts";
import { GROUP_LABEL, GROUP_UNIT } from "./labels.ts";
import type { SalesActionData } from "./sales-action.ts";
import { decodeOrderHistory, type OptionCustomer, type OptionProduct } from "./sales-decode.ts";

const GROUPS: readonly ProductGroup[] = [
  "tui_ngcs",
  "single_film_pouch",
  "laminated_pouch",
  "laminated_roll",
];

const TYPES: readonly { value: OrderType; label: string }[] = [
  { value: "reprint", label: "Tái bản" },
  { value: "reprint_edit", label: "Chỉnh sửa" },
  { value: "new_print", label: "In mới" },
];

type HistoryFeed = { orderId: string; records: ChangeRecord[]; failed: boolean };

function countOf(value: number): string {
  return value.toLocaleString("vi-VN");
}

function ActionAlert({ alert }: { alert: FrameAlert }) {
  return (
    <p className="strip strip--danger" role="alert" data-testid="action-strip">
      <span>{alert.message}</span> <code className="code">{alert.code}</code>
      {alert.children.length > 0 && (
        <ul data-testid="action-children">
          {alert.children.map((child, index) => (
            <li key={`${child.kind}-${index}`} data-child-code={child.code ?? ""}>
              {child.label}
              {child.code ? "" : " (chưa có mã)"}
            </li>
          ))}
        </ul>
      )}
    </p>
  );
}

function DesignFrame({ fileKey }: { fileKey: string | null }) {
  const [open, setOpen] = useState(false);
  const escape = useRef<((event: KeyboardEvent) => void) | null>(null);
  const label = fileKey ?? "Ảnh thiết kế";

  function unlisten() {
    if (escape.current === null) return;
    window.removeEventListener("keydown", escape.current, true);
    escape.current = null;
  }

  function closeZoom() {
    unlisten();
    setOpen(false);
  }

  function openZoom() {
    unlisten();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      unlisten();
      setOpen(false);
    };
    escape.current = onKey;
    window.addEventListener("keydown", onKey, true);
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className="order-thumb"
        data-testid="sales-detail-design"
        aria-label="Xem ảnh thiết kế"
        onClick={openZoom}
      >
        {label}
      </button>
      {open ? (
        <div className="design-zoom" onClick={closeZoom}>
          <div
            className="design-zoom__frame"
            role="dialog"
            aria-modal="true"
            aria-label="Ảnh thiết kế"
            data-testid="sales-design-zoom"
            onClick={(event) => event.stopPropagation()}
          >
            <p>{label}</p>
          </div>
        </div>
      ) : null}
    </>
  );
}

function PayLines({ lines }: { lines: readonly { label: string; value: string; strong: boolean; testId?: string }[] }) {
  return (
    <div className="order-pay">
      {lines.map((line) => (
        <Fragment key={line.label}>
          <span className="order-pay__label">{line.label}</span>
          {moneyValue(line)}
          {line.label.startsWith("VAT") || line.label === "Đã thu" ? (
            <span className="order-pay__rule" aria-hidden="true" />
          ) : null}
        </Fragment>
      ))}
    </div>
  );
}

function moneyValue(line: { value: string; strong: boolean; testId?: string }): ReactNode {
  return line.strong ? (
    <strong className="num" data-testid={line.testId}>
      {line.value}
    </strong>
  ) : (
    <span className="num" data-testid={line.testId}>
      {line.value}
    </span>
  );
}

function LedgerRow({ line }: { line: OrderLineView }) {
  const amount = line.unitPrice === null ? null : lineGoods(line.quantity, line.unitPrice);
  return (
    <tr data-testid="sales-ledger-row" data-line-id={line.id}>
      <td>
        <span className="order-line__name">{line.productName}</span>
      </td>
      <td className="num" data-testid="ledger-ordered">
        {quantityLabel(line.ledger.ordered, line.productGroup)}
      </td>
      <td className="num">{line.unitPrice === null ? "—" : countOf(line.unitPrice)}</td>
      <td className="num">{amount === null ? "—" : countOf(amount)}</td>
    </tr>
  );
}

function shareOf(value: number, total: number): string {
  if (total <= 0) return "0%";
  return `${Math.min(100, Math.round((value / total) * 100))}%`;
}

function StageBar({ line }: { line: OrderLineView }) {
  const ordered = line.ledger.ordered;
  const steps = [
    { testId: "ledger-received", label: "Nhận", value: line.ledger.received, tone: "received" },
    { testId: "ledger-produced", label: "SX", value: line.ledger.produced, tone: "produced" },
    { testId: "ledger-delivered", label: "Giao", value: line.ledger.delivered, tone: "delivered" },
  ].filter((step) => step.value > 0);
  if (steps.length === 0) return null;
  return (
    <tr className="order-progress-row" data-line-id={line.id}>
      <td colSpan={4}>
        <div className="order-progress">
          {steps.map((step) => (
            <div key={step.testId} className="order-progress__track">
              <span
                className={`order-progress__fill order-progress__fill--${step.tone}`}
                data-testid={step.testId}
                role="meter"
                aria-label={step.label}
                aria-valuemin={0}
                aria-valuemax={ordered}
                aria-valuenow={step.value}
                style={{ width: shareOf(step.value, ordered) }}
              />
            </div>
          ))}
        </div>
      </td>
    </tr>
  );
}

function SalesList({
  rows,
  scroll,
  wrapRef,
  padY,
  onOpen,
}: {
  rows: readonly OrderRowView[];
  scroll: boolean;
  wrapRef: RefObject<HTMLDivElement | null>;
  padY: number;
  onOpen: (orderId: string) => void;
}) {
  return (
    <div
      className={scroll ? "catalog-table-wrap table-wrap--scroll" : "catalog-table-wrap"}
      ref={wrapRef}
      style={{ "--row-pad": `${padY}px` } as CSSProperties}
    >
      <table className="catalog-table" data-testid="sales-list">
        <thead>
          <tr>
            <th>Ngày</th>
            <th>Khách hàng</th>
            <th>Nhãn hàng</th>
            <th>Số lượng</th>
            <th>Trạng thái</th>
            <th style={{ textAlign: "right" }}>Tổng cần thanh toán</th>
            <th style={{ textAlign: "right" }}>Đã thu</th>
            <th style={{ textAlign: "right" }}>Còn phải thu</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={8} className="catalog-table__empty">
                Không có dữ liệu phù hợp
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={row.id}
                className="catalog-table__row"
                data-testid="sales-row"
                data-order-code={row.code}
                data-order-id={row.id}
                data-order-state={row.state}
                onClick={() => onOpen(row.id)}
              >
                <td data-testid="sales-row-date">{row.dateLabel}</td>
                <td>{row.customerName}</td>
                <td data-testid="sales-row-name">
                  {row.lines.map((line, index) => (
                    <span key={index} className="sales-cell-line">
                      {line.name}
                    </span>
                  ))}
                </td>
                <td data-testid="sales-row-qty">
                  {row.lines.map((line, index) => (
                    <span key={index} className="sales-cell-line">
                      {line.quantityLabel}
                    </span>
                  ))}
                </td>
                <td>
                  <span className={`order-pill order-pill--${row.face}`} data-testid="sales-row-state">
                    {row.faceLabel}
                  </span>
                </td>
                <td style={{ textAlign: "right" }}>{row.collect}</td>
                <td style={{ textAlign: "right" }}>{row.paid}</td>
                <td style={{ textAlign: "right" }}>{row.receivable}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function ViewOrder({
  order,
  actions,
  history,
  alert,
  onEdit,
}: {
  order: OrderView;
  actions: readonly string[];
  history: HistoryFeed | null;
  alert: FrameAlert | null;
  onEdit: () => void;
}) {
  const feed = history !== null && history.orderId === order.id ? history : null;
  return (
    <div className="drawer-view">
      <div className="drawer-view__body order-drawer" data-testid="sales-drawer" data-order-code={order.code}>
        {alert === null ? null : <ActionAlert alert={alert} />}
        <table className="order-lines">
          <thead>
            <tr>
              <th>Tên sản phẩm</th>
              <th className="num">Số lượng</th>
              <th className="num">Đơn giá</th>
              <th className="num">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line) => (
              <Fragment key={line.id}>
                <LedgerRow line={line} />
                <StageBar line={line} />
              </Fragment>
            ))}
          </tbody>
        </table>
        <div className="order-summary">
          <DesignFrame fileKey={order.designFileKey} />
          <PayLines lines={drawerMoney(order)} />
        </div>
        <details>
          <summary>Chứng từ liên quan</summary>
        </details>
        <details>
          <summary>Trục in và quy cách</summary>
          <dl className="order-tool">
            <div>
              <dt>Số trục</dt>
              <dd data-testid="sales-detail-tool-qty">{countOf(order.tool.cylinderQuantity)}</dd>
            </div>
            <div>
              <dt>Đơn giá trục</dt>
              <dd data-testid="sales-detail-tool-price">{dongOf(order.tool.cylinderUnitPrice)}</dd>
            </div>
            <div>
              <dt>Khuôn in</dt>
              <dd data-testid="sales-detail-plate-fee">{dongOf(order.tool.plateFee)}</dd>
            </div>
            <div>
              <dt>Tổng phí trục</dt>
              <dd data-testid="sales-detail-tool-total">{dongOf(order.toolAmount)}</dd>
            </div>
          </dl>
        </details>
        <details>
          <summary>Lịch sử sửa ({feed?.records.length ?? 0})</summary>
          {feed?.failed ? (
            <p className="sales-hint" role="alert">
              Không tải được lịch sử
            </p>
          ) : feed === null || feed.records.length === 0 ? (
            <p className="sales-hint">Chưa có thay đổi</p>
          ) : (
            <ChangeLog history={feed.records} />
          )}
        </details>
      </div>
      <OrderActions order={order} actions={actions} onEdit={onEdit} />
    </div>
  );
}

function dongOf(value: number): string {
  return `${countOf(value)} đ`;
}

function CreateOrder({
  draft,
  customers,
  products,
  alert,
  onDraft,
  onClose,
}: {
  draft: CreateDraft;
  customers: readonly OptionCustomer[];
  products: readonly OptionProduct[];
  alert: FrameAlert | null;
  onDraft: (draft: CreateDraft) => void;
  onClose: () => void;
}) {
  const pending = useNavigation().state !== "idle";
  const fields = createFormFields(draft);
  const shown = draft.group === null ? products : products.filter((product) => product.productGroup === draft.group);

  function patchLine(index: number, patch: Partial<CreateLine>) {
    onDraft({
      ...draft,
      lines: draft.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)),
    });
  }

  function addLine() {
    const product = products.find((item) => item.id === draft.pickerProductId);
    if (product === undefined) return;
    onDraft({
      ...draft,
      pickerProductId: "",
      lines: [
        ...draft.lines,
        {
          productId: product.id,
          name: product.name,
          productGroup: product.productGroup,
          quantity: "",
          unitPrice: "",
        },
      ],
    });
  }

  return (
    <Form method="post" data-testid="create-order" className="order-create">
      <div className="drawer-form__body">
        {alert === null ? null : <ActionAlert alert={alert} />}
        <input type="hidden" name="intent" value="create" />
        <input type="hidden" name="orderType" value={fields.orderType} />
        <input type="hidden" name="lines" value={fields.lines} />
        <div className="order-pair">
          <select
            name="customerId"
            aria-label="Khách hàng"
            data-testid="create-order-customer"
            className="field__input"
            value={draft.customerId}
            onChange={(event) => onDraft({ ...draft, customerId: event.target.value })}
          >
            <option value="">Khách hàng</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
          <input
            name="brand"
            aria-label="Thương hiệu"
            placeholder="Thương hiệu"
            data-testid="create-order-brand"
            className="field__input"
            value={draft.brand}
            onChange={(event) => onDraft({ ...draft, brand: event.target.value })}
          />
        </div>
        <div className="order-choices" aria-label="Nhóm sản phẩm">
          {GROUPS.map((value) => (
            <button
              key={value}
              type="button"
              className={draft.group === value ? "is-on" : ""}
              aria-pressed={draft.group === value}
              onClick={() => onDraft({ ...draft, group: draft.group === value ? null : value })}
            >
              {GROUP_LABEL[value]}
            </button>
          ))}
        </div>
        <div className="order-choices" aria-label="Loại đơn">
          {TYPES.map((type) => (
            <button
              key={type.value}
              type="button"
              className={draft.orderType === type.value ? "is-on" : ""}
              aria-pressed={draft.orderType === type.value}
              onClick={() => onDraft({ ...draft, orderType: draft.orderType === type.value ? "" : type.value })}
            >
              {type.label}
            </button>
          ))}
        </div>
        <div className="order-add">
          <select
            aria-label="Sản phẩm"
            data-testid="create-line-product"
            className="field__input"
            value={draft.pickerProductId}
            onChange={(event) => onDraft({ ...draft, pickerProductId: event.target.value })}
          >
            <option value="">Chọn sản phẩm từ catalog</option>
            {shown.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            data-testid="create-line-add"
            className="button button--ghost"
            disabled={draft.pickerProductId === ""}
            onClick={addLine}
          >
            Thêm
          </button>
        </div>
        <div className="order-sheet">
        {draft.lines.length > 0 && (
          <div className="order-line-edit order-line-head">
            <span>Tên hàng</span>
            <span>Số lượng</span>
            <span>Đơn giá</span>
            <span>Thành tiền</span>
          </div>
        )}
        {draft.lines.map((line, index) => (
          <div key={`${line.productId}-${index}`} className="order-line-edit" data-testid="create-order-line">
            <span>{line.name}</span>
            <span className="order-line-qty">
              <input
                value={line.quantity}
                onChange={(event) => patchLine(index, { quantity: event.target.value })}
                inputMode="numeric"
                placeholder="Số lượng"
                aria-label="Số lượng"
                data-testid="create-line-quantity"
                className="field__input"
              />
              <span>{GROUP_UNIT[line.productGroup]}</span>
            </span>
            <input
              value={line.unitPrice}
              onChange={(event) => patchLine(index, { unitPrice: event.target.value })}
              inputMode="numeric"
              placeholder="Đơn giá"
              aria-label="Đơn giá"
              data-testid="create-line-price"
              className="field__input"
            />
            <span className="num">{createLineAmount(line)}</span>
          </div>
        ))}
        <div className="order-pay-sheet">
          <div className="order-thumb">Ảnh mẫu</div>
          {createPreview(draft.lines).map((line) => (
            <Fragment key={line.label}>
              <span className="num">{line.label}</span>
              {moneyValue(line)}
            </Fragment>
          ))}
        </div>
        </div>
        <textarea
          className="field__input"
          aria-label="Ghi chú"
          placeholder="Ghi chú"
          rows={3}
          value={draft.note}
          onChange={(event) => onDraft({ ...draft, note: event.target.value })}
        />
      </div>
      <div className="drawer-footer">
        <button type="button" className="button button--ghost" onClick={onClose} disabled={pending}>
          Hủy bỏ
        </button>
        <button type="submit" data-testid="create-order-submit" className="button button--primary" disabled={pending}>
          Lưu đơn hàng
        </button>
      </div>
    </Form>
  );
}

export function SalesFrame({
  orders,
  customers,
  products,
  actionData,
  actions,
}: {
  orders: readonly OrderView[];
  customers: readonly OptionCustomer[];
  products: readonly OptionProduct[];
  actionData: SalesActionData | undefined;
  actions: readonly string[];
}) {
  const [tab, setTab] = useState<(typeof SALES_TABS)[number]["id"]>("open");
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState<FrameDrawer>({ kind: "closed" });
  const [draft, setDraft] = useState<CreateDraft>(emptyDraft);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [history, setHistory] = useState<HistoryFeed | null>(null);
  const navigation = useNavigation();
  const editSubmitting = navigation.formData?.get("intent") === "edit";
  const [editSent, setEditSent] = useState(false);
  const rows = projectOrders(orders, tab, query);
  const fitting = tab !== "open";
  const { wrapRef, pageSize, padY } = useFitPagination(fitting, `${tab}:${query}:${rows.length}`);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * pageSize;
  const shown = tab === "open" ? rows : rows.slice(start, start + pageSize);
  const orderId = drawer.kind === "view" || drawer.kind === "edit" ? drawer.orderId : null;
  const order = orderId === null ? null : (orders.find((item) => item.id === orderId) ?? null);
  if (editSubmitting && !editSent) setEditSent(true);
  if (
    editSent &&
    !editSubmitting &&
    navigation.state === "idle" &&
    drawer.kind === "edit" &&
    actionData?.status === 200 &&
    actionData.error === undefined &&
    actionData.orderId === drawer.orderId
  ) {
    setEditSent(false);
    setDrawer({ kind: "view", orderId: drawer.orderId });
  }
  const placement = order === null ? null : placeOrder(order);
  const alert = frameAlert(actionData, drawer);

  function close() {
    setDrawer({ kind: "closed" });
    setDraft(emptyDraft());
    setEditDraft(null);
  }

  function openEdit() {
    if (order === null) return;
    setEditDraft(draftFromOrder(order));
    setDrawer({ kind: "edit", orderId: order.id });
  }

  function showView() {
    if (drawer.kind !== "edit") return;
    setDrawer({ kind: "view", orderId: drawer.orderId });
  }

  function openCreate() {
    setDraft(emptyDraft());
    setDrawer({ kind: "create" });
  }

  async function openView(orderId: string) {
    setHistory(null);
    setDrawer({ kind: "view", orderId });
    const target = orders.find((item) => item.id === orderId);
    const names = new Map((target?.lines ?? []).map((line) => [line.id, line.productName]));
    try {
      const response = await fetch(`/api/sales/orders/${orderId}/history`, { credentials: "include" });
      const body = await readJson(response, decodeOrderHistory);
      const records = [
        ...body.history,
        ...body.lines.flatMap((entry) =>
          entry.history.map((row) => ({
            ...row,
            field: `${names.get(entry.lineId) ?? "Dòng hàng"} · ${row.field}`,
          })),
        ),
      ].sort((left, right) => right.at - left.at);
      setHistory({ orderId, records, failed: false });
    } catch {
      setHistory({ orderId, records: [], failed: true });
    }
  }

  return (
    <main className="page page--sales">
      <div className="catalog-tabs-bar" data-testid="sales-toolbar">
        <div className="tabs" role="tablist">
          {SALES_TABS.map((entry) => (
            <button
              key={entry.id}
              role="tab"
              type="button"
              aria-selected={tab === entry.id}
              data-testid={entry.testId}
              className="tabs__tab"
              onClick={() => setTab(entry.id)}
            >
              {entry.label}
            </button>
          ))}
        </div>
        <div className="catalog-toolbar__actions">
          <SearchField
            testId="sales-search"
            searchLabel="Tìm khách hàng, nhãn, mã"
            placeholder="Tìm khách hàng, nhãn, mã"
            query={query}
            onQuery={setQuery}
          />
          {canCreateOrder(actions) && (
            <button type="button" data-testid="open-create-order" className="button button--primary" onClick={openCreate}>
              Tạo đơn hàng
            </button>
          )}
        </div>
      </div>
      <section className="catalog-section">
        <SalesList
          rows={shown}
          scroll={tab === "open"}
          wrapRef={wrapRef}
          padY={tab === "open" ? 12 : padY}
          onOpen={(orderId) => {
            void openView(orderId);
          }}
        />
        {tab === "open" ? null : (
          <Pagination
            safePage={safePage}
            pageCount={pageCount}
            pageItems={getPageItems(safePage, pageCount)}
            onPageChange={setPage}
            testId="sales-pagination"
          />
        )}
      </section>
      <Drawer isOpen={drawer.kind === "create"} title="Tạo đơn hàng" onClose={close}>
        <CreateOrder
          draft={draft}
          customers={customers}
          products={products}
          alert={alert}
          onDraft={setDraft}
          onClose={close}
        />
      </Drawer>
      <Drawer
        isOpen={(drawer.kind === "view" || drawer.kind === "edit") && order !== null}
        title={drawer.kind === "edit" ? `Sửa ${order?.customer.name ?? ""}` : (order?.customer.name ?? "")}
        status={
          order === null || placement === null ? null : (
            <>
              <span className={`order-pill order-pill--${placement.face}`} data-testid="sales-detail-state">
                {FACE_LABEL[placement.face]}
              </span>
              <button type="button" className="sales-print" data-testid="sales-print" aria-label="In" onClick={() => window.print()}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 9V4h12v5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                  <path d="M6 14h12v6H6z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
              </button>
            </>
          )
        }
        onClose={close}
      >
        {order === null ? null : drawer.kind === "edit" && editDraft !== null ? (
          <OrderEdit
            orderId={order.id}
            draft={editDraft}
            customers={customers}
            products={products}
            alert={alert === null ? null : <ActionAlert alert={alert} />}
            onDraft={setEditDraft}
            onCancel={showView}
          />
        ) : (
          <ViewOrder order={order} actions={actions} history={history} alert={alert} onEdit={openEdit} />
        )}
      </Drawer>
    </main>
  );
}
