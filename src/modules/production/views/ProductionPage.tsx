import { useState } from "react";
import { useLoaderData, useRevalidator } from "react-router";
import { labelFor } from "../../../labels/index.ts";
import { apiFetch, readJson, tryReadJson, SmartDate } from "../../platform/public.ts";
import { can, readScreenMe, ScreenRefusal, type ActionCode, type Role } from "../../access/public.ts";
import { CreateWorkOrderDrawer, type CreatePayload, type ReworkTarget } from "./CreateWorkOrderDrawer.tsx";
import { WorkOrderDrawer } from "./WorkOrderDrawer.tsx";
import { errorText, formatQuantity } from "./format.ts";
import type {
  ProductionBoardData,
  ProductionOptionsData,
  ProductionRights,
  StageCard,
  WorkOrderView,
} from "./types.ts";

export type ProductionLoaderData =
  | { allowed: false }
  | {
      allowed: true;
      role: Role;
      rights: ProductionRights;
      board: ProductionBoardData;
      options: ProductionOptionsData;
    };

function rightsOf(role: Role): ProductionRights {
  const allowed = (action: ActionCode): boolean => can(role, action) === "allow";
  return {
    report: allowed("report_work_step"),
    complete: allowed("complete_work_stage"),
    correct: allowed("correct_step_report"),
    create: allowed("create_work_order"),
    cancel: allowed("cancel_draft_work_order"),
    priority: allowed("mark_card_priority"),
    pause: allowed("pause_work_order"),
  };
}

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
  return { allowed: true, role: me.employee.role, rights: rightsOf(me.employee.role), board, options };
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

  const { board, options, rights } = data;
  const needle = query.trim().toLocaleLowerCase("vi");
  const visible = (cards: StageCard[]): StageCard[] => {
    if (needle === "") return cards;
    return cards.filter((card) =>
      [card.orderCode, card.productName, card.customerName ?? ""].some((value) =>
        value.toLocaleLowerCase("vi").includes(needle),
      ),
    );
  };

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

  const run = async (action: () => Promise<Response>) => {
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
          {rights.create ? (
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
          ) : null}
        </div>
      </header>
      <section className="production-board" data-testid="production-board">
        {board.columns.map((column) => {
          const waiting = visible(column.waiting);
          const doing = visible(column.doing);
          const total = waiting.length + doing.length;
          return (
            <div className="production-column" key={column.stage} data-testid={`production-column-${column.stage}`}>
              <h2 className="production-column__title">
                {labelFor("work_step", column.stage)}
                <span className="production-column__count">{total}</span>
              </h2>
              {total === 0 ? (
                <p className="production-column__empty">{labelFor("empty", "work_orders")}</p>
              ) : (
                <>
                  <div
                    className="production-row production-row--doing"
                    data-testid={`production-row-${column.stage}-doing`}
                  >
                    <span className="production-row__title">
                      {labelFor("work_order_state", "in_progress")}
                    </span>
                    {doing.map((card) => (
                      <StageCardButton key={`${card.id}-${card.stage}`} card={card} onOpen={openOrder} />
                    ))}
                  </div>
                  <div
                    className="production-row production-row--waiting"
                    data-testid={`production-row-${column.stage}-waiting`}
                  >
                    <span className="production-row__title">
                      {labelFor("production_badge", "waiting")}
                    </span>
                    {waiting.map((card) => (
                      <StageCardButton key={`${card.id}-${card.stage}`} card={card} onOpen={openOrder} />
                    ))}
                  </div>
                </>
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
          rights={rights}
          onClose={() => setDrawer({ kind: "none" })}
          error={error}
          pending={pending}
          onApprove={() =>
            void run(() => apiFetch(`/api/production/orders/${selected.id}/approve`, { method: "POST", json: {} }))
          }
          onSaveMaterials={(lines) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}`, {
                method: "PATCH",
                json: { lines: lines.map((line) => ({ ...line, quantity: String(line.quantity) })) },
              }),
            )
          }
          onAddOutput={(stage, quantity) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}/stages/${stage}/output`, {
                method: "POST",
                json: { quantity },
              }),
            )
          }
          onCorrectOutput={(stage, quantity) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}/stages/${stage}/correct`, {
                method: "POST",
                json: { quantity },
              }),
            )
          }
          onCompleteStage={(stage, scrap) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}/stages/${stage}/complete`, {
                method: "POST",
                json: { scrapKind: scrap.kind, scrapQuantity: scrap.quantity },
              }),
            )
          }
          onIssue={(payload) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}/issues`, {
                method: "POST",
                json: payload,
              }),
            )
          }
          onSetPriority={(priority) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}/priority`, {
                method: "POST",
                json: { priority },
              }),
            )
          }
          onPause={(reason) =>
            void run(() =>
              apiFetch(`/api/production/orders/${selected.id}/pause`, {
                method: "POST",
                json: { reason },
              }),
            )
          }
          onResume={() =>
            void run(() => apiFetch(`/api/production/orders/${selected.id}/resume`, { method: "POST", json: {} }))
          }
          onCloseOrder={() =>
            void run(() => apiFetch(`/api/production/orders/${selected.id}/close`, { method: "POST", json: {} }))
          }
          onRework={() => startRework(selected)}
          onCancelOrder={() =>
            void run(() => apiFetch(`/api/production/orders/${selected.id}/cancel`, { method: "POST", json: {} }))
          }
        />
      ) : null}
    </main>
  );
}

function StageCardButton({ card, onOpen }: { card: StageCard; onOpen: (orderId: string) => void }) {
  return (
    <button
      type="button"
      className="production-card"
      data-testid={`production-card-${card.stage}-${card.id}`}
      onClick={() => onOpen(card.id)}
    >
      <span className="production-card__code" data-testid={`production-card-code-${card.stage}-${card.id}`}>
        {card.orderCode}
      </span>
      <span className="production-card__name">{card.productName}</span>
      <span className="production-card__meta">
        {card.customerName ?? labelFor("work_order_origin", "stock")}
      </span>
      <span className="production-card__footer">
        <span data-testid={`production-card-output-${card.stage}-${card.id}`}>
          {card.targetQuantity === null
            ? formatQuantity(card.outputQuantity, card.unit)
            : `${formatQuantity(card.outputQuantity, card.unit)} / ${formatQuantity(card.targetQuantity, card.unit)}`}
        </span>
        <SmartDate at={card.createdAt} />
      </span>
      {card.done || card.priority || card.paused || card.awaitingSettlement ? (
        <span className="production-card__badges">
          {card.done ? (
            <span className="production-badge is-success" data-testid={`production-badge-done-${card.stage}-${card.id}`}>
              {labelFor("job_card_state", "finished")}
            </span>
          ) : null}
          {card.priority ? (
            <span className="production-badge is-priority" data-testid={`production-badge-priority-${card.stage}-${card.id}`}>
              {labelFor("production_badge", "priority")}
            </span>
          ) : null}
          {card.awaitingSettlement ? (
            <span
              className="production-badge is-warning"
              data-testid={`production-badge-settlement-${card.stage}-${card.id}`}
            >
              {labelFor("production_badge", "awaiting_settlement")}
            </span>
          ) : null}
          {card.paused ? (
            <span className="production-badge is-danger" data-testid={`production-badge-paused-${card.stage}-${card.id}`}>
              {labelFor("job_card_state", "paused")}
              {card.pauseReason === null ? null : (
                <span className="production-badge__reason" data-testid={`production-pause-reason-${card.stage}-${card.id}`}>
                  {card.pauseReason}
                </span>
              )}
            </span>
          ) : null}
        </span>
      ) : null}
    </button>
  );
}
