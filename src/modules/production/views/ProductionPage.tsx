import { useState } from "react";
import { useLoaderData, useRevalidator } from "react-router";
import { labelFor } from "../../../labels/index.ts";
import { apiFetch, readJson, tryReadJson, SmartDate } from "../../platform/public.ts";
import { readScreenMe, ScreenRefusal, type Role } from "../../access/public.ts";
import { CreateWorkOrderDrawer, type CreatePayload, type ReworkTarget } from "./CreateWorkOrderDrawer.tsx";
import { WorkOrderDrawer } from "./WorkOrderDrawer.tsx";
import { errorText, formatQuantity } from "./format.ts";
import type { ProductionBoardData, ProductionOptionsData, WorkOrderCard, WorkOrderView } from "./types.ts";

const COLUMNS: readonly WorkOrderCard["state"][] = ["draft", "ready", "in_progress", "done", "cancel"];

export type ProductionLoaderData =
  | { allowed: false }
  | {
      allowed: true;
      role: Role;
      board: ProductionBoardData;
      options: ProductionOptionsData;
    };

export async function productionLoader(): Promise<ProductionLoaderData> {
  const me = await readScreenMe("production");
  if (me === null) return { allowed: false };
  const [boardRes, optionsRes] = await Promise.all([
    apiFetch("/api/production/board"),
    apiFetch("/api/production/options"),
  ]);
  if (!boardRes.ok || !optionsRes.ok) return { allowed: false };
  const [board, options] = await Promise.all([
    readJson(boardRes, (raw) => (raw as { board: ProductionBoardData }).board),
    readJson(optionsRes, (raw) => (raw as { options: ProductionOptionsData }).options),
  ]);
  return { allowed: true, role: me.employee.role, board, options };
}

export async function productionAction() {
  return null;
}

type DrawerState = { kind: "none" } | { kind: "create" } | { kind: "order" };

async function failureOf(response: Response): Promise<string> {
  const body = await tryReadJson<{ error?: string }>(response, (raw) => raw as { error?: string });
  return body?.error ?? "";
}

export default function ProductionPage() {
  const data = useLoaderData() as ProductionLoaderData;
  const revalidator = useRevalidator();
  const [drawer, setDrawer] = useState<DrawerState>({ kind: "none" });
  const [selected, setSelected] = useState<WorkOrderView | null>(null);
  const [rework, setRework] = useState<ReworkTarget | null>(null);
  const [createKey, setCreateKey] = useState(0);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (!data.allowed) return <ScreenRefusal screen="production" />;

  const { board, options } = data;
  const needle = query.trim().toLocaleLowerCase("vi");
  const visible = board.orders.filter((order) => {
    if (needle === "") return true;
    return [order.code, order.productName, order.customerName ?? ""].some((value) =>
      value.toLocaleLowerCase("vi").includes(needle),
    );
  });

  const refresh = () => {
    revalidator.revalidate();
  };

  const openOrder = async (orderId: string) => {
    setError("");
    const response = await apiFetch(`/api/production/orders/${orderId}`);
    if (!response.ok) {
      setError(errorText(await failureOf(response)));
      return;
    }
    const body = await readJson(response, (raw) => raw as { order: WorkOrderView });
    setSelected(body.order);
    setDrawer({ kind: "order" });
  };

  const run = async (action: () => Promise<Response>, fallback: () => void) => {
    try {
      setPending(true);
      setError("");
      const response = await action();
      if (!response.ok) {
        setError(errorText(await failureOf(response)));
        return;
      }
      const body = await readJson(response, (raw) => raw as { order?: WorkOrderView });
      if (body.order !== undefined) setSelected(body.order);
      fallback();
      refresh();
    } catch {
      setError(errorText(""));
    } finally {
      setPending(false);
    }
  };

  const create = async (payload: CreatePayload) => {
    const response = await apiFetch("/api/production/orders", { method: "POST", json: payload });
    if (!response.ok) throw new Error(await failureOf(response));
    const body = await readJson(response, (raw) => raw as { order: WorkOrderView });
    setSelected(body.order);
    setRework(null);
    setDrawer({ kind: "order" });
    refresh();
  };

  const startRework = (order: WorkOrderView) => {
    if (order.salesOrderLineId === null) return;
    setRework({
      orderId: order.id,
      salesOrderLineId: order.salesOrderLineId,
      productName: order.productName,
      quantity: order.quantity,
      unit: order.unit,
      createdAt: order.createdAt,
    });
    setCreateKey((value) => value + 1);
    setError("");
    setDrawer({ kind: "create" });
  };

  const stateLabel = (state: WorkOrderCard["state"]): string => labelFor("work_order_state", state);

  return (
    <main className="page page--production">
      <header className="catalog-toolbar">
        <h1 className="page__title">{labelFor("screen", "production")}</h1>
        <div className="catalog-toolbar__actions">
          <input
            className="catalog-search__input"
            data-testid="production-search"
            placeholder={labelFor("field", "work_order_search")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="button"
            className="button button--primary"
            data-testid="production-create-open"
            onClick={() => {
              setError("");
              setRework(null);
              setCreateKey((value) => value + 1);
              setDrawer({ kind: "create" });
            }}
          >
            {labelFor("action", "create_work_order")}
          </button>
        </div>
      </header>
      <section className="production-board" data-testid="production-board">
        {COLUMNS.map((state) => {
          const cards = visible.filter((order) => order.state === state);
          return (
            <div className="production-column" key={state} data-testid={`production-column-${state}`}>
              <h2 className="production-column__title">
                {stateLabel(state)}
                <span className="production-column__count">{cards.length}</span>
              </h2>
              {cards.length === 0 ? (
                <p className="production-column__empty">{labelFor("empty", "work_orders")}</p>
              ) : (
                cards.map((order) => (
                  <button
                    type="button"
                    className="production-card"
                    key={order.id}
                    data-testid={`production-card-${order.id}`}
                    onClick={() => openOrder(order.id)}
                  >
                    <span className="production-card__code">
                      <SmartDate at={order.createdAt} />
                    </span>
                    <span className="production-card__name">{order.productName}</span>
                    <span className="production-card__meta">
                      {order.customerName ?? labelFor("work_order_origin", "stock")}
                    </span>
                    <span className="production-card__footer">
                      <span>{formatQuantity(order.quantity, order.unit)}</span>
                      <span>{`${String(order.stepsDone)}/${String(order.stepsTotal)}`}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          );
        })}
      </section>
      {error !== "" && drawer.kind === "none" ? (
        <p role="alert" className="production-alert" data-testid="production-alert">
          {error}
        </p>
      ) : null}
      <CreateWorkOrderDrawer
        key={createKey}
        isOpen={drawer.kind === "create"}
        options={options}
        rework={rework}
        onClose={() => setDrawer({ kind: "none" })}
        onCreate={create}
      />
      {selected !== null && drawer.kind === "order" ? (
        <WorkOrderDrawer
          order={selected}
          materials={options.materials}
          onClose={() => setDrawer({ kind: "none" })}
          error={error}
          pending={pending}
          onApprove={() =>
            void run(
              () => apiFetch(`/api/production/orders/${selected.id}/approve`, { method: "POST", json: {} }),
              () => undefined,
            )
          }
          onSaveMaterials={(lines) =>
            void run(
              () =>
                apiFetch(`/api/production/orders/${selected.id}`, {
                  method: "PATCH",
                  json: { lines: lines.map((line) => ({ ...line, quantity: String(line.quantity) })) },
                }),
              () => undefined,
            )
          }
          onReportStep={(stepId, payload) =>
            void run(
              () =>
                apiFetch(`/api/production/orders/${selected.id}/steps/${stepId}/report`, {
                  method: "POST",
                  json: {
                    goodQuantity: payload.goodQuantity,
                    machine: payload.machine,
                    scrap: payload.scrap.map((entry) => ({
                      kind: entry.kind,
                      quantity: String(entry.quantity),
                    })),
                  },
                }),
              () => undefined,
            )
          }
          onCorrectStep={(stepId, goodQuantity) =>
            void run(
              () =>
                apiFetch(`/api/production/orders/${selected.id}/steps/${stepId}/correct`, {
                  method: "POST",
                  json: { goodQuantity },
                }),
              () => undefined,
            )
          }
          onIssue={(payload) =>
            void run(
              () =>
                apiFetch(`/api/production/orders/${selected.id}/issues`, {
                  method: "POST",
                  json: payload,
                }),
              () => undefined,
            )
          }
          onCloseOrder={() =>
            void run(
              () => apiFetch(`/api/production/orders/${selected.id}/close`, { method: "POST", json: {} }),
              () => undefined,
            )
          }
          onRework={() => startRework(selected)}
          onCancelOrder={() =>
            void run(
              () => apiFetch(`/api/production/orders/${selected.id}/cancel`, { method: "POST", json: {} }),
              () => undefined,
            )
          }
        />
      ) : null}
    </main>
  );
}
