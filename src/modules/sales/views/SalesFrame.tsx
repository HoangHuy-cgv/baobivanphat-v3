import { Fragment, useRef, useState } from "react";
import { Form, useNavigation } from "react-router";

import type { Role } from "../../access/public.ts";
import {
  apiFetch,
  CatalogTable,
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
import type { OrderLineView, OrderView, ProductGroup } from "../model/order.ts";
import { labelFor } from "../../../labels/index.ts";
import { OrderActions } from "./OrderActions.tsx";
import { OrderEdit, OrderFormBody } from "./OrderEdit.tsx";
import { designFileUrl, isDesignPdf, isStoredDesignFile, uploadDesignFile } from "./MediaThumb.tsx";
import { OrderWorkspacePanel, type DrawerSubView } from "./OrderWorkspacePanel.tsx";
import { ToolChargeDrawer } from "./ToolChargeDrawer.tsx";
import {
  FACE_LABEL,
  SALES_TABS,
  canCreateOrder,
  draftFromOrder,
  drawerMoney,
  emptyDraft,
  formatAmount,
  frameAlert,
  placeOrder,
  projectOrders,
  quantityLabel,
  viewActions,
  type CreateDraft,
  type EditDraft,
  type FrameAlert,
  type FrameDrawer,
  type SalesTab,
} from "./frame.ts";
import {
  CHILD_LABEL,
  GROUP_LABEL,
  ORDER_TYPE_LABEL,
  PRINT_TYPE_LABEL,
  ROUTE_LABEL,
} from "./labels.ts";
import type { SalesActionData } from "./sales-action.ts";
import type { OptionCustomer, OptionProduct, OrderHistoryBody, OrderWorkspaceBody } from "./types.ts";

function AlertBox({ alert }: { alert: FrameAlert }) {
  return (
    <div role="alert" className="sales-alert" data-testid="sales-alert">
      <p>{alert.text}</p>
      {alert.children && alert.children.length > 0 ? (
        <ul>
          {alert.children.map((child, index) => (
            <li key={`${child.kind}-${child.id ?? index}`}>
              {CHILD_LABEL[child.kind] ?? child.kind}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ProgressBars({ line }: { line: OrderLineView }) {
  const { ordered, received, produced, delivered, settled, remaining } = line.ledger;
  if (received === 0 && produced === 0 && delivered === 0) return null;
  const base = Math.max(ordered, settled, 1);
  const stages = [
    { key: "received", label: "Nhận", val: received, fill: "order-progress__fill--received" },
    { key: "produced", label: "SX", val: produced, fill: "order-progress__fill--produced" },
    { key: "delivered", label: "Giao", val: delivered, fill: "order-progress__fill--delivered" },
  ].filter((stage) => stage.val > 0);
  return (
    <tr className="order-progress-row">
      <td colSpan={4}>
        <div className="order-progress">
          <span>
            Đặt {quantityLabel(ordered, line.productGroup)}
            {stages.map((stage) => ` · ${stage.label} ${quantityLabel(stage.val, line.productGroup)}`)}
            {` · Còn ${quantityLabel(remaining, line.productGroup)}`}
          </span>
          {stages.map((stage) => (
            <div key={stage.key} className="order-progress__track">
              <div
                className={`order-progress__fill ${stage.fill}`}
                style={{ width: `${Math.min(100, Math.round((stage.val / base) * 100))}%` }}
              />
            </div>
          ))}
        </div>
      </td>
    </tr>
  );
}

export function SalesFrame({
  orders,
  customers,
  products,
  actionData,
  actions,
  role,
  initialOrderId = null,
  initialWorkspace = null,
  initialHistory = null,
}: {
  orders: OrderView[];
  customers: OptionCustomer[];
  products: OptionProduct[];
  actionData: SalesActionData | undefined;
  actions: string[];
  role: Role;
  initialOrderId?: string | null;
  initialWorkspace?: OrderWorkspaceBody | null;
  initialHistory?: ChangeRecord[] | null;
}) {
  const navigation = useNavigation();
  const pending = navigation.state !== "idle";
  const allowCreate = canCreateOrder(actions);

  const [tab, setTab] = useState<SalesTab>(() => {
    if (!initialOrderId) return "open";
    const found = orders.find((entry) => entry.id === initialOrderId);
    return found ? placeOrder(found).tab : "open";
  });
  const [query, setQuery] = useState("");
  const [drawer, setDrawer] = useState<FrameDrawer>(() =>
    initialOrderId ? { kind: "view", orderId: initialOrderId } : { kind: "closed" },
  );
  const [subView, setSubView] = useState<DrawerSubView>(null);
  const [createDraft, setCreateDraft] = useState<CreateDraft>(() => emptyDraft());
  const [createGroup, setCreateGroup] = useState<ProductGroup | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft | null>(null);
  const [designEdit, setDesignEdit] = useState(false);
  const [designKeyInput, setDesignKeyInput] = useState("");
  const [zoomKey, setZoomKey] = useState<string | null>(null);
  const [uploadingDesign, setUploadingDesign] = useState(false);
  const [uploadDesignError, setUploadDesignError] = useState<string | null>(null);

  const handleDesignUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingDesign(true);
    setUploadDesignError(null);
    try {
      setDesignKeyInput(await uploadDesignFile(file));
    } catch {
      setUploadDesignError(labelFor("error", "photo_upload_failed"));
    } finally {
      setUploadingDesign(false);
    }
  };
  const [toolChargeOpen, setToolChargeOpen] = useState(false);

  const [workspaceState, setWorkspaceState] = useState<{
    orderId: string;
    data: OrderWorkspaceBody;
  } | null>(() =>
    initialOrderId && initialWorkspace
      ? { orderId: initialOrderId, data: initialWorkspace }
      : null,
  );
  const [historyState, setHistoryState] = useState<{
    orderId: string;
    entries: ChangeRecord[];
  } | null>(() =>
    initialOrderId && initialHistory
      ? { orderId: initialOrderId, entries: initialHistory }
      : null,
  );
  const [receiptToggle, setReceiptToggle] = useState<{ orderId: string; open: boolean } | null>(null);
  const [prevAction, setPrevAction] = useState<SalesActionData | undefined>(actionData);
  const viewSeq = useRef(0);

  if (actionData !== prevAction) {
    setPrevAction(actionData);
    if (actionData && actionData.status < 400 && !actionData.error) {
      if (actionData.intent === "cancel-draft") {
        setDrawer({ kind: "closed" });
        setSubView(null);
      } else if (actionData.intent === "create" && actionData.orderId !== "") {
        setDrawer({ kind: "view", orderId: actionData.orderId });
        setTab("open");
        setSubView(null);
        setCreateDraft(emptyDraft());
        setCreateGroup(null);
      } else if (actionData.intent === "edit" && actionData.orderId !== "") {
        setDrawer({ kind: "view", orderId: actionData.orderId });
        setEditDraft(null);
        setSubView(null);
      } else if (
        actionData.intent === "record-pt" ||
        actionData.intent === "allocate-pt" ||
        actionData.intent === "approve-pt" ||
        actionData.intent === "cancel-pt" ||
        actionData.intent === "unlink-pt"
      ) {
        setSubView(null);
      } else if (actionData.intent === "design") {
        setDesignEdit(false);
      }
      if (
        actionData.intent === "create-tool-charge" ||
        actionData.intent === "update-tool-charge"
      ) {
        setToolChargeOpen(false);
      }
      if (actionData.workspace) {
        setWorkspaceState({
          orderId: actionData.workspace.order.id,
          data: actionData.workspace,
        });
      }
      if (actionData.history) {
        setHistoryState({
          orderId: actionData.orderId,
          entries: actionData.history,
        });
      }
    }
  }

  async function openView(orderId: string) {
    viewSeq.current += 1;
    const token = viewSeq.current;
    setDrawer({ kind: "view", orderId });
    setSubView(null);
    setDesignEdit(false);
    setZoomKey(null);
    setToolChargeOpen(false);
    setWorkspaceState(null);
    setHistoryState(null);
    const target = orders.find((entry) => entry.id === orderId);
    const lineNames = new Map((target?.lines ?? []).map((line) => [line.id, line.productName]));
    try {
      const [wsRes, histRes] = await Promise.all([
        apiFetch(`/api/sales/orders/${orderId}/workspace`),
        apiFetch(`/api/sales/orders/${orderId}/history`),
      ]);
      if (viewSeq.current !== token) return;
      if (wsRes.ok) {
        const ws = await readJson<OrderWorkspaceBody>(wsRes);
        if (viewSeq.current === token) setWorkspaceState({ orderId, data: ws });
      }
      if (histRes.ok) {
        const body = await readJson<OrderHistoryBody>(histRes);
        const combined = [
          ...body.history,
          ...body.lines.flatMap((entry) =>
            entry.history.map((row) => ({
              ...row,
              field: `${lineNames.get(entry.lineId) ?? "Dòng hàng"} · ${row.field}`,
            })),
          ),
        ];
        if (viewSeq.current === token) setHistoryState({ orderId, entries: combined });
      }
    } catch (error) {
      console.warn("sales workspace/history load failed", { orderId, error });
      if (viewSeq.current === token) setHistoryState({ orderId, entries: [] });
    }
  }

  const allRows = projectOrders(orders, query);
  const rows = allRows.filter((row) => row.tab === tab);
  const counts: Record<SalesTab, number> = { open: 0, done: 0, cancel: 0 };
  for (const entry of allRows) counts[entry.tab] += 1;
  const fitting = tab !== "open";
  const { wrapRef, pageSize, padY } = useFitPagination(fitting, `${tab}:${query}:${rows.length}`);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const visibleRows = fitting ? rows.slice((safePage - 1) * pageSize, safePage * pageSize) : rows;

  const activeOrder =
    drawer.kind === "view" || drawer.kind === "edit"
      ? orders.find((entry) => entry.id === drawer.orderId) ?? null
      : null;
  const activeAlert = frameAlert(actionData, drawer);
  const placedActive = activeOrder ? placeOrder(activeOrder) : null;
  const activeWorkspace =
    activeOrder && workspaceState?.orderId === activeOrder.id ? workspaceState.data : null;
  const activeHistory =
    activeOrder && historyState?.orderId === activeOrder.id ? historyState.entries : [];
  const canCollectActive =
    activeOrder !== null &&
    activeWorkspace !== null &&
    activeOrder.state !== "cancel" &&
    activeWorkspace.permissions.canRecordReceipt &&
    (activeOrder.state === "draft"
      ? activeOrder.orderPaid < activeOrder.orderTotal
      : activeOrder.orderReceivable > 0);
  const receiptOpen =
    activeOrder !== null && receiptToggle?.orderId === activeOrder.id
      ? receiptToggle.open
      : placedActive?.face === "pending_deposit";

  return (
    <div className="page page--sales">
      <div className="catalog-toolbar">
        <div className="tabs" role="tablist" aria-label="Trạng thái đơn hàng">
          {SALES_TABS.map((item) => (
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
            testId="sales-search"
            searchLabel="Tìm đơn hàng"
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
              data-testid="sales-create-open"
              className="button button--primary"
              onClick={() => {
                setCreateDraft(emptyDraft());
                setCreateGroup(null);
                setDrawer({ kind: "create" });
              }}
            >
              Tạo đơn hàng
            </button>
          ) : null}
        </div>
      </div>

      <section className="catalog-section">
        <CatalogTable
          testId="sales-table"
          wrapRef={fitting ? wrapRef : undefined}
          wrapClassName={tab === "open" ? "table-wrap--scroll" : undefined}
          total={visibleRows.length}
          headers={[
            <th key="date">{labelFor("field", "date")}</th>,
            <th key="customer">{labelFor("entity", "customer")}</th>,
            <th key="brand">{labelFor("entity", "brand")}</th>,
            <th key="quantity" className="num">{labelFor("field", "quantity")}</th>,
            <th key="status" className="center">{labelFor("field", "status")}</th>,
            <th key="amount-to-collect" className="num">{labelFor("money", "amount_to_collect")}</th>,
            <th key="order-paid" className="num">{labelFor("money", "order_paid")}</th>,
            <th key="order-receivable" className="num">{labelFor("money", "order_receivable")}</th>,
          ]}
        >
          {visibleRows.map((row) => (
            <tr
              key={row.id}
              className="catalog-table__row"
              data-testid={`sales-row-${row.code}`}
              onClick={() => {
                void openView(row.id);
              }}
              style={{ ["--row-pad-y" as string]: `${tab === "open" ? 12 : padY}px` }}
            >
              <td><SmartDate at={row.createdAt} /></td>
              <td>{row.customerName}</td>
              <td>{row.brandDisplay}</td>
              <td className="num">{row.quantityLabel}</td>
              <td className="center">
                <span className={`order-pill order-pill--${row.face}`}>
                  {row.faceLabel}
                </span>
              </td>
              <td className="num">{row.amountToCollect}</td>
              <td className="num">{row.paidLabel}</td>
              <td className="num">{row.receivableLabel}</td>
            </tr>
          ))}
        </CatalogTable>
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

      <Drawer
        isOpen={drawer.kind === "create"}
        title="Tạo đơn hàng"
        onClose={() => setDrawer({ kind: "closed" })}
      >
        <OrderFormBody
          mode="create"
          role={role}
          draft={createDraft}
          customers={customers}
          products={products}
          selectedGroup={createGroup}
          onSelectGroup={setCreateGroup}
          onDraft={(next) => setCreateDraft(next as CreateDraft)}
          alert={activeAlert}
          pending={pending}
          onCancel={() => setDrawer({ kind: "closed" })}
        />
      </Drawer>

      <Drawer
        isOpen={drawer.kind === "edit" && activeOrder !== null && editDraft !== null}
        title={activeOrder ? `Sửa · ${activeOrder.customer.name}` : "Sửa đơn hàng"}
        onClose={() => {
          if (activeOrder) setDrawer({ kind: "view", orderId: activeOrder.id });
          else setDrawer({ kind: "closed" });
        }}
      >
        {editDraft !== null ? (
          <OrderEdit
            role={role}
            draft={editDraft}
            customers={customers}
            products={products}
            alert={activeAlert}
            pending={pending}
            onDraft={setEditDraft}
            onCancel={() => {
              if (activeOrder) setDrawer({ kind: "view", orderId: activeOrder.id });
            }}
          />
        ) : null}
      </Drawer>

      <Drawer
        isOpen={drawer.kind === "view" && activeOrder !== null}
        title={activeOrder ? activeOrder.customer.name : ""}
        status={
          activeOrder && placedActive ? (
            <span className={`order-pill order-pill--${placedActive.face}`} data-testid="sales-view-pill">
              {FACE_LABEL[placedActive.face]}
            </span>
          ) : undefined
        }
        onPrint={activeOrder && placedActive ? () => window.print() : undefined}
        onClose={() => {
          setDrawer({ kind: "closed" });
          setSubView(null);
          setZoomKey(null);
        }}
      >
        {activeOrder ? (
          <div className="drawer-view">
            <div className="drawer-view__body order-drawer">
              {activeAlert ? <AlertBox alert={activeAlert} /> : null}

              <table className="order-lines" data-testid="sales-view-lines">
                <thead>
                  <tr>
                    <th>{labelFor("field", "product_name")}</th>
                    <th className="num">{labelFor("field", "quantity")}</th>
                    <th className="num">{labelFor("field", "unit_price")}</th>
                    <th className="num">{labelFor("money", "line_amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeOrder.lines.map((line) => (
                    <Fragment key={line.id}>
                      <tr>
                        <td className="order-line__name">
                          <div>
                            {activeOrder.brand &&
                            !line.productName
                              .toLowerCase()
                              .includes(activeOrder.brand.toLowerCase())
                              ? `${line.productName} · ${activeOrder.brand}`
                              : line.productName}
                          </div>
                          {line.designFileKey && line.designFileKey !== activeOrder.designFileKey ? (
                            <button
                              type="button"
                              className="sales-inline-link"
                              onClick={() => setZoomKey(line.designFileKey)}
                            >
                              {line.designFileKey}
                            </button>
                          ) : null}
                        </td>
                        <td className="num" data-testid={`sales-line-qty-${line.id}`}>
                          {quantityLabel(line.ledger.settled, line.productGroup)}
                        </td>
                        <td className="num">
                          {line.unitPrice !== null ? formatAmount(line.unitPrice) : "—"}
                        </td>
                        <td className="num" data-testid={`sales-line-amount-${line.id}`}>
                          {formatAmount(line.lineAmount)}
                        </td>
                      </tr>
                      <ProgressBars line={line} />
                    </Fragment>
                  ))}
                  {activeOrder.toolAmount > 0 ? (
                    <tr className="order-line--tool" data-testid="sales-view-tool-row">
                      <td className="order-line__name">
                        {activeOrder.printType === "offset"
                          ? labelFor("work_tool", "plate")
                          : `Trục in (${activeOrder.tool.cylinderQuantity} trục)`}
                      </td>
                      <td className="num">—</td>
                      <td className="num">—</td>
                      <td className="num">{formatAmount(activeOrder.toolAmount)}</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>

              <ToolChargeDrawer
                order={activeOrder}
                workspace={activeWorkspace}
                pending={pending}
                open={toolChargeOpen}
                onOpenChange={setToolChargeOpen}
              />

              <div className="order-summary">
                {activeOrder.printed ? (
                  <div className="sales-design-col">
                    <button
                      type="button"
                      className="order-thumb"
                      onClick={() => {
                        if (activeOrder.designFileKey) setZoomKey(activeOrder.designFileKey);
                      }}
                    >
                      {activeOrder.designFileKey ?? labelFor("field", "design_file_empty")}
                    </button>
                    {viewActions(activeOrder, actions).design ? (
                      <button
                        type="button"
                        className="sales-inline-link"
                        onClick={() => {
                          setDesignKeyInput(activeOrder.designFileKey ?? "");
                          setDesignEdit((open) => !open);
                        }}
                      >
                        {designEdit ? labelFor("action", "close") : "Đổi tệp"}
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div />
                )}

                <div className="order-pay">
                  {drawerMoney(activeOrder).map((line) => (
                    <Fragment key={line.label}>
                      <span
                        className={
                          canCollectActive && line.testId === "sales-money-receivable"
                            ? "order-pay__label sales-due-label"
                            : line.strong
                              ? "order-pay__label order-pay__total"
                              : "order-pay__label"
                        }
                      >
                        {line.label}
                        {canCollectActive && line.testId === "sales-money-receivable" ? (
                          <button
                            type="button"
                            data-testid="sales-collect-toggle"
                            className={`sales-collect-toggle${receiptOpen ? " is-open" : ""}`}
                            onClick={() =>
                              setReceiptToggle({ orderId: activeOrder.id, open: !receiptOpen })
                            }
                          >
                            {receiptOpen ? "− Thu tiền" : "+ Thu tiền"}
                          </button>
                        ) : null}
                      </span>
                      <span
                        data-testid={line.testId}
                        className={line.strong ? "num order-pay__total" : "num"}
                      >
                        {line.value}
                      </span>
                      {line.underline ? <div className="order-pay__rule" /> : null}
                    </Fragment>
                  ))}
                </div>
              </div>

              {designEdit && activeOrder.printed ? (
                <Form method="post" className="sales-inline-form">
                  <input type="hidden" name="intent" value="design" />
                  <input type="hidden" name="id" value={activeOrder.id} />
                  <input type="hidden" name="orderId" value={activeOrder.id} />
                  <input
                    type="text"
                    name="key"
                    className="field__input"
                    aria-label="Khóa tệp thiết kế mới"
                    value={designKeyInput}
                    onChange={(event) => setDesignKeyInput(event.target.value)}
                  />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    aria-label="Tải file thiết kế"
                    data-testid="sales-design-upload"
                    disabled={uploadingDesign}
                    onChange={(event) => {
                      void handleDesignUpload(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                  {uploadDesignError === null ? null : (
                    <span className="strip strip--danger" role="alert">
                      {uploadDesignError}
                    </span>
                  )}
                  <button type="submit" className="button button--primary" disabled={pending}>
                    Lưu tệp
                  </button>
                </Form>
              ) : null}

              <OrderWorkspacePanel
                key={`${activeOrder.id}:${activeOrder.state}:${activeOrder.orderPaid}:${activeOrder.orderReceivable}`}
                order={activeOrder}
                workspace={activeWorkspace}
                subView={subView}
                receiptOpen={receiptOpen}
                pending={pending}
                onSubView={setSubView}
              />

              <details className="sales-details">
                <summary className="sales-details__title">Trục in & Quy cách</summary>
                <dl className="order-tool">
                  <div>
                    <dt>Nhóm hàng</dt>
                    <dd>{activeOrder.productGroup ? GROUP_LABEL[activeOrder.productGroup] : "—"}</dd>
                  </div>
                  <div>
                    <dt>{labelFor("field", "print_type")}</dt>
                    <dd>{activeOrder.printType ? PRINT_TYPE_LABEL[activeOrder.printType] : "—"}</dd>
                  </div>
                  <div>
                    <dt>Loại đơn</dt>
                    <dd>{activeOrder.orderType ? ORDER_TYPE_LABEL[activeOrder.orderType] : "—"}</dd>
                  </div>
                  {activeOrder.route ? (
                    <div>
                      <dt>Tuyến</dt>
                      <dd>{ROUTE_LABEL[activeOrder.route]}</dd>
                    </div>
                  ) : null}
                  {activeOrder.brand ? (
                    <div>
                      <dt>{labelFor("entity", "brand")}</dt>
                      <dd>{activeOrder.brand}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>Kinh doanh</dt>
                    <dd>{activeOrder.salesperson ?? "—"}</dd>
                  </div>
                  {activeOrder.note ? (
                    <div>
                      <dt>Ghi chú</dt>
                      <dd>{activeOrder.note}</dd>
                    </div>
                  ) : null}
                </dl>
              </details>

              <details className="sales-details">
                <summary className="sales-details__title">
                  Lịch sử sửa ({activeHistory.length})
                </summary>
                <ChangeLog history={activeHistory} />
              </details>
            </div>

            <OrderActions
              order={activeOrder}
              actions={actions}
              pending={pending}
              onEdit={() => {
                setEditDraft(draftFromOrder(activeOrder));
                setDrawer({ kind: "edit", orderId: activeOrder.id });
              }}
              onToolCharge={() => setToolChargeOpen(true)}
            />
          </div>
        ) : null}
      </Drawer>

      {zoomKey ? (
        <div
          className="design-zoom"
          role="dialog"
          aria-modal="true"
          aria-label="Xem tệp thiết kế"
          onClick={() => setZoomKey(null)}
        >
          <div className="design-zoom__frame" onClick={(event) => event.stopPropagation()}>
            <p>{zoomKey}</p>
            {isStoredDesignFile(zoomKey) ? (
              isDesignPdf(zoomKey) ? (
                <a className="button" href={designFileUrl(zoomKey)} target="_blank" rel="noreferrer">
                  Mở file
                </a>
              ) : (
                <img src={designFileUrl(zoomKey)} alt="Ảnh thiết kế" className="quote-media-preview-img" />
              )
            ) : null}
            <button type="button" className="button" onClick={() => setZoomKey(null)}>
              {labelFor("action", "close")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
