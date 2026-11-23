import { useState } from "react";
import { useLoaderData, useRevalidator } from "react-router";
import { labelFor } from "../../../labels/index.ts";
import { apiFetch, readJson, tryReadJson } from "../../platform/public.ts";
import { readScreenMe, ScreenRefusal, type Role } from "../../access/public.ts";
import { OrderPurchaseTab } from "./OrderPurchaseTab.tsx";
import { SilkPurchaseTab } from "./SilkPurchaseTab.tsx";
import { StockPurchaseTab } from "./StockPurchaseTab.tsx";
import { PurchaseOrderCreateDrawer } from "./PurchaseOrderCreateDrawer.tsx";
import { PurchaseOrderViewDrawer } from "./PurchaseOrderViewDrawer.tsx";
import { PurchaseReturnDrawer } from "./PurchaseReturnDrawer.tsx";
import { SilkDispatchDrawer } from "./SilkDispatchDrawer.tsx";
import { SilkJobViewDrawer } from "./SilkJobViewDrawer.tsx";
import type {
  DrawerState,
  OrderQueueNeed,
  OrderQueuePurchaseOrder,
  PurchaseBoardData,
  PurchaseOptionsData,
  PurchaseOrderView,
  PurchaseTab,
  SilkQueueOrderLine,
  SilkQueuePrintJob,
  StockUnitFilter,
} from "./types.ts";

export type PurchaseLoaderData =
  | { allowed: false }
  | {
      allowed: true;
      role: Role;
      actions: string[];
      board: PurchaseBoardData;
      options: PurchaseOptionsData;
    };

export async function purchaseLoader(): Promise<PurchaseLoaderData> {
  const me = await readScreenMe("purchase");
  if (me === null) return { allowed: false };

  const [boardRes, optionsRes] = await Promise.all([
    apiFetch("/api/purchase/board"),
    apiFetch("/api/purchase/options"),
  ]);

  if (!boardRes.ok || !optionsRes.ok) {
    return { allowed: false };
  }

  const [board, options] = await Promise.all([
    readJson(boardRes, (raw) => raw as PurchaseBoardData),
    readJson(optionsRes, (raw) => raw as PurchaseOptionsData),
  ]);

  return {
    allowed: true,
    role: me.employee.role,
    actions: me.actions,
    board,
    options,
  };
}

export async function purchaseAction() {
  return null;
}

export default function PurchasePage() {
  const data = useLoaderData() as PurchaseLoaderData;
  const revalidator = useRevalidator();

  const [tab, setTab] = useState<PurchaseTab>("order");
  const [unitFilter, setUnitFilter] = useState<StockUnitFilter>("all");
  const [drawer, setDrawer] = useState<DrawerState>({ kind: "none" });
  const [selectedPoOverride, setSelectedPoOverride] = useState<PurchaseOrderView | null>(null);
  const [query, setQuery] = useState("");
  const [selectedSilkLineIds, setSelectedSilkLineIds] = useState<Set<string>>(new Set());

  if (!data.allowed) {
    return <ScreenRefusal screen="purchase" />;
  }

  const { board, options } = data;

  const refresh = () => {
    revalidator.revalidate();
  };

  const handleCreatePo = async (payload: {
    origin: "order" | "stock";
    salesOrderId?: string;
    supplierId: string;
    unit: "van_phat" | "blowing_machine";
    note?: string;
    lines: Array<{
      kind: "printed_film" | "plain_film" | "accessory" | "pouch";
      materialId?: string | null;
      salesOrderLineId?: string | null;
      quantity: number;
      unitPrice: number;
      unit?: "meter" | "kg" | "piece" | "roll";
    }>;
  }) => {
    const res = await apiFetch("/api/purchase/orders", {
      method: "POST",
      json: payload,
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    refresh();
  };

  const handleCancelPo = async (orderId: string, reason: string) => {
    const res = await apiFetch(`/api/purchase/orders/${orderId}/cancel`, {
      method: "POST",
      json: { reason },
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    refresh();
  };

  const handleClosePoShort = async (orderId: string) => {
    const res = await apiFetch(`/api/purchase/orders/${orderId}/close-short`, {
      method: "POST",
      json: {},
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    const data = await tryReadJson<{ order?: PurchaseOrderView }>(
      res,
      (raw) => raw as { order?: PurchaseOrderView },
    );
    if (data?.order) setSelectedPoOverride(data.order);
    refresh();
  };

  const handleReceivePo = async (payload: {
    orderId: string;
    lines: Array<{ lineId: string; quantity: number }>;
    note?: string;
    closeShort?: boolean;
  }) => {
    const res = await apiFetch(`/api/purchase/orders/${payload.orderId}/receipts`, {
      method: "POST",
      json: {
        lines: payload.lines,
        note: payload.note,
        closeShort: payload.closeShort,
      },
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    const data = await tryReadJson<{ order?: PurchaseOrderView }>(
      res,
      (raw) => raw as { order?: PurchaseOrderView },
    );
    if (data?.order) setSelectedPoOverride(data.order);
    refresh();
  };

  const handleReturnPo = async (payload: {
    receiptId: string;
    reason: "wrong_spec" | "damaged" | "print_error";
    proofPhotoKey: string;
    note?: string;
    lines: Array<{ lineId: string; quantity: number }>;
  }) => {
    const res = await apiFetch(`/api/purchase/receipts/${payload.receiptId}/return`, {
      method: "POST",
      json: {
        reason: payload.reason,
        proofPhotoKey: payload.proofPhotoKey,
        note: payload.note,
        lines: payload.lines,
      },
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    const data = await tryReadJson<{ order?: PurchaseOrderView }>(
      res,
      (raw) => raw as { order?: PurchaseOrderView },
    );
    if (data?.order) setSelectedPoOverride(data.order);
    refresh();
  };

  const handleTogglePoInvoiced = async (orderId: string, invoiced: boolean) => {
    const res = await apiFetch(`/api/purchase/orders/${orderId}/invoiced`, {
      method: "POST",
      json: { invoiced },
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    refresh();
  };

  const handleCreatePrintJob = async (payload: {
    supplierId?: string;
    note?: string;
    lines: Array<{
      salesOrderLineId: string;
      quantity: number;
      unitPrice?: number | null;
    }>;
  }) => {
    const res = await apiFetch("/api/purchase/print-jobs", {
      method: "POST",
      json: payload,
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    setSelectedSilkLineIds(new Set());
    refresh();
  };

  const handleSendPrintJob = async (jobId: string) => {
    const res = await apiFetch(`/api/purchase/print-jobs/${jobId}/send`, {
      method: "POST",
      json: {},
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    refresh();
  };

  const handleReturnPrintJob = async (
    jobId: string,
    lines: Array<{ lineId: string; returned?: number; damaged?: number; unitPrice?: number | null }>,
  ) => {
    const res = await apiFetch(`/api/purchase/print-jobs/${jobId}/return`, {
      method: "POST",
      json: { lines },
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    refresh();
  };

  const handleCancelPrintJob = async (jobId: string) => {
    const res = await apiFetch(`/api/purchase/print-jobs/${jobId}/cancel`, {
      method: "POST",
      json: {},
    });
    if (!res.ok) {
      const body = await tryReadJson<{ error?: string }>(res, (raw) => raw as { error?: string });
      throw new Error(body?.error ?? labelFor("refusal", "unknown_error"));
    }
    refresh();
  };

  const handleToggleSilkLine = (line: SilkQueueOrderLine) => {
    setSelectedSilkLineIds((prev) => {
      const next = new Set(prev);
      if (next.has(line.salesOrderLineId)) {
        next.delete(line.salesOrderLineId);
      } else {
        next.add(line.salesOrderLineId);
      }
      return next;
    });
  };

  const handleStartSilkDispatch = () => {
    const selectedLines = board.silkOrders
      .filter(
        (item): item is SilkQueueOrderLine =>
          item.kind === "order_line" && selectedSilkLineIds.has(item.salesOrderLineId),
      )
      .map((l) => ({
        salesOrderLineId: l.salesOrderLineId,
        productId: l.productId,
        productName: l.productName,
        unit: l.unit,
        quantity: String(l.quantity),
        unitPrice: l.unitPrice !== null ? String(l.unitPrice) : null,
      }));

    setDrawer({ kind: "create_silk", selectedLines });
  };

  const handleCreateFromNeed = (need: OrderQueueNeed) => {
    setDrawer({
      kind: "create_order",
      origin: "order",
      salesOrderId: need.salesOrder.id,
      customerName: need.salesOrder.customer.name,
      initialLines: need.lines.map((l) => ({
        materialId: l.materialId ?? "",
        quantity: String(l.quantity),
        unitPrice: "50000",
        name: l.name,
        kind: l.kind,
        salesOrderLineId: l.salesOrderLineId,
        productId: l.productId,
      })),
    });
  };

  const activePo =
    (drawer.kind === "view_order" || drawer.kind === "return_order") &&
    selectedPoOverride &&
    selectedPoOverride.id === drawer.orderId
      ? selectedPoOverride
      : drawer.kind === "view_order" || drawer.kind === "return_order"
        ? (board.orderQueue
            .filter((item): item is OrderQueuePurchaseOrder => item.kind === "purchase_order")
            .map((item) => item.order)
            .concat(board.stockOrders)
            .find((o) => o.id === drawer.orderId) ?? null)
        : null;

  const activeJob =
    drawer.kind === "view_silk" || drawer.kind === "return_silk"
      ? (board.silkOrders
          .filter((item): item is SilkQueuePrintJob => item.kind === "print_job")
          .map((item) => item.printJob)
          .find((j) => j.id === drawer.printJobId) ?? null)
      : null;

  return (
    <div className="page page--purchase">
      <div className="catalog-toolbar">
        <div className="tabs" role="tablist" aria-label={labelFor("screen", "purchase")}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "order"}
            className="tabs__tab"
            onClick={() => {
              setTab("order");
              setQuery("");
            }}
            data-testid="purchase-tab-order"
          >
            Mua theo đơn
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "silk"}
            className="tabs__tab"
            onClick={() => {
              setTab("silk");
              setQuery("");
            }}
            data-testid="purchase-tab-silk"
          >
            Gia công in lụa
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "stock"}
            className="tabs__tab"
            onClick={() => {
              setTab("stock");
              setQuery("");
            }}
            data-testid="purchase-tab-stock"
          >
            Mua vật tư kho
          </button>
        </div>

        <div className="catalog-toolbar__actions">
          <div className="catalog-search">
            <input
              type="search"
              className="field__input catalog-search__input"
              placeholder="Tìm theo tên..."
              aria-label="Tìm theo tên"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="purchase-search-input"
            />
          </div>

          {tab === "stock" ? (
            <div className="seg-group" role="group" aria-label="Lọc đơn vị">
              <button
                type="button"
                className={`seg-btn${unitFilter === "all" ? " seg-btn--active" : ""}`}
                onClick={() => setUnitFilter("all")}
                data-testid="filter-unit-all"
              >
                {labelFor("time_span", "all")}
              </button>
              <button
                type="button"
                className={`seg-btn${unitFilter === "van_phat" ? " seg-btn--active" : ""}`}
                onClick={() => setUnitFilter("van_phat")}
                data-testid="filter-unit-van-phat"
              >
                {labelFor("accounting_unit", "van_phat")}
              </button>
              <button
                type="button"
                className={`seg-btn${unitFilter === "may_thoi" ? " seg-btn--active" : ""}`}
                onClick={() => setUnitFilter("may_thoi")}
                data-testid="filter-unit-may-thoi"
              >
                {labelFor("accounting_unit", "blowing_machine")}
              </button>
            </div>
          ) : null}

          {tab === "silk" ? (
            <button
              type="button"
              className="button button--primary"
              disabled={selectedSilkLineIds.size === 0}
              onClick={handleStartSilkDispatch}
              data-testid="silk-create-job-btn"
            >
              {labelFor("action", "create_print_job")}
            </button>
          ) : null}

          {tab === "stock" ? (
            <button
              type="button"
              className="button button--primary"
              onClick={() => setDrawer({ kind: "create_order", origin: "stock" })}
              data-testid="stock-create-po-btn"
            >
              {labelFor("action", "create_purchase_order")}
            </button>
          ) : null}
        </div>
      </div>

      {tab === "order" ? (
        <OrderPurchaseTab
          items={board.orderQueue}
          query={query}
          onSelectOrder={(orderId) => setDrawer({ kind: "view_order", orderId })}
          onCreateFromNeed={handleCreateFromNeed}
        />
      ) : null}

      {tab === "silk" ? (
        <SilkPurchaseTab
          items={board.silkOrders}
          query={query}
          selectedLineIds={selectedSilkLineIds}
          onToggleLine={handleToggleSilkLine}
          onSelectJob={(jobId) => setDrawer({ kind: "view_silk", printJobId: jobId })}
        />
      ) : null}

      {tab === "stock" ? (
        <StockPurchaseTab
          orders={board.stockOrders}
          query={query}
          unitFilter={unitFilter}
          onSelectOrder={(orderId) => setDrawer({ kind: "view_order", orderId })}
        />
      ) : null}

      {drawer.kind === "create_order" ? (
        <PurchaseOrderCreateDrawer
          isOpen={true}
          origin={drawer.origin}
          salesOrderId={drawer.salesOrderId}
          customerName={drawer.customerName}
          initialLines={drawer.initialLines}
          suppliers={options.suppliers}
          materials={options.materials}
          onClose={() => setDrawer({ kind: "none" })}
          onSubmit={handleCreatePo}
        />
      ) : null}

      {drawer.kind === "view_order" && activePo !== null ? (
        <PurchaseOrderViewDrawer
          isOpen={true}
          order={activePo}
          onClose={() => setDrawer({ kind: "none" })}
          onReceive={handleReceivePo}
          onOpenReturn={(orderId, receiptId) =>
            setDrawer({ kind: "return_order", orderId, receiptId })
          }
          onCloseShort={handleClosePoShort}
          onCancelOrder={handleCancelPo}
          onToggleInvoiced={handleTogglePoInvoiced}
        />
      ) : null}

      {drawer.kind === "return_order" && activePo !== null ? (
        <PurchaseReturnDrawer
          isOpen={true}
          order={activePo}
          initialReceiptId={drawer.receiptId}
          onClose={() => {
            if (activePo) setDrawer({ kind: "view_order", orderId: activePo.id });
            else setDrawer({ kind: "none" });
          }}
          onSubmit={handleReturnPo}
        />
      ) : null}

      {drawer.kind === "create_silk" ? (
        <SilkDispatchDrawer
          isOpen={true}
          selectedLines={drawer.selectedLines}
          suppliers={options.suppliers}
          onClose={() => setDrawer({ kind: "none" })}
          onSubmit={handleCreatePrintJob}
        />
      ) : null}

      {drawer.kind === "view_silk" && activeJob !== null ? (
        <SilkJobViewDrawer
          isOpen={true}
          job={activeJob}
          onClose={() => setDrawer({ kind: "none" })}
          onSendJob={handleSendPrintJob}
          onReturnJob={handleReturnPrintJob}
          onCancelJob={handleCancelPrintJob}
        />
      ) : null}
    </div>
  );
}
