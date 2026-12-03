import { useState } from "react";
import { labelFor } from "../../../labels/index.ts";
import { Drawer, SmartDate } from "../../platform/public.ts";
import { formatQuantity, unitText } from "./format.ts";
import type { MaterialOption, ProductionRights, WorkOrderHistoryView, WorkOrderView } from "./types.ts";

const SCRAP_KINDS = ["laminated_film", "mono_film", "blown_plastic"] as const;

function stateTone(state: WorkOrderView["state"]): string {
  if (state === "done") return "is-success";
  if (state === "cancel") return "is-danger";
  if (state === "in_progress") return "is-active";
  return "is-muted";
}

function historyLabel(field: string): string {
  if (field === "priority") return labelFor("production_badge", "priority");
  if (field === "pause") return labelFor("job_card_state", "paused");
  return field;
}

function historyValue(entry: WorkOrderHistoryView): string {
  if (entry.reason !== null && entry.reason !== "") return entry.reason;
  if (entry.field === "priority") {
    return entry.after === "1" ? labelFor("production_badge", "on") : labelFor("production_badge", "off");
  }
  return entry.after ?? "—";
}

export function WorkOrderDrawer({
  order,
  materials,
  rights,
  onClose,
  onApprove,
  onSaveMaterials,
  onAddOutput,
  onCorrectOutput,
  onCompleteStage,
  onIssue,
  onSetPriority,
  onPause,
  onResume,
  onCloseOrder,
  onCancelOrder,
  onRework,
  error,
  pending,
}: {
  order: WorkOrderView;
  materials: MaterialOption[];
  rights: ProductionRights;
  onClose: () => void;
  onApprove: () => void;
  onSaveMaterials: (lines: { materialId: string; quantity: number }[]) => void;
  onAddOutput: (stage: string, quantity: number) => void;
  onCorrectOutput: (stage: string, quantity: number) => void;
  onCompleteStage: (stage: string, scrap: { kind: string; quantity: number }) => void;
  onIssue: (payload: { materialId: string; quantity: number; note?: string }) => void;
  onSetPriority: (priority: boolean) => void;
  onPause: (reason: string) => void;
  onResume: () => void;
  onCloseOrder: () => void;
  onCancelOrder: () => void;
  onRework: () => void;
  error: string;
  pending: boolean;
}) {
  const orderCode = order.code;
  const openStages = order.stages.filter((stage) => !stage.done);
  const [entryStage, setEntryStage] = useState(openStages[0]?.stage ?? "");
  const activeStage = openStages.some((stage) => stage.stage === entryStage)
    ? entryStage
    : (openStages[0]?.stage ?? "");
  const running = order.state === "ready" || order.state === "in_progress";
  const canReport = rights.report && running && !order.paused && openStages.length > 0;
  const canCorrect =
    rights.correct &&
    order.state !== "cancel" &&
    !order.paused &&
    order.stages.length > 0;
  const correctStage = order.stages.some((stage) => stage.stage === entryStage)
    ? entryStage
    : (order.stages[0]?.stage ?? "");
  const showCancel = order.canCancel && rights.cancel;
  const showApprove = order.canApprove && rights.create;
  const showClose = order.canClose && rights.create;
  const showRework = order.state === "done" && order.salesOrderLineId !== null && rights.create;
  const hasFooterAction = showCancel || showApprove || showClose || showRework;

  return (
    <Drawer
      isOpen
      title={order.productName}
      status={
        <span className={`production-pill ${stateTone(order.state)}`} data-testid="production-view-pill">
          {labelFor("work_order_state", order.state)}
        </span>
      }
      onClose={onClose}
    >
      <div className="drawer-view">
        <div className="drawer-view__body">
          <div className="production-group">
            <dl className="property-list">
              <div className="property-item">
                <dt>{labelFor("entity", "work_order")}</dt>
                <dd data-testid="production-view-code">{orderCode}</dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("entity", "product")}</dt>
                <dd data-testid="production-view-product">{order.productName}</dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("entity", "sales_order")}</dt>
                <dd>
                  {order.salesOrderCode === null
                    ? labelFor("work_order_origin", "stock")
                    : `${order.salesOrderCode} · ${order.customerName ?? ""}`}
                </dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("field", "quantity")}</dt>
                <dd>{formatQuantity(order.quantity, order.unit)}</dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("field", "produced_quantity")}</dt>
                <dd data-testid="production-view-produced">{formatQuantity(order.producedQuantity, order.unit)}</dd>
              </div>
              <div className="property-item">
                <dt>{labelFor("field", "created_date")}</dt>
                <dd>
                  <SmartDate at={order.createdAt} />
                </dd>
              </div>
              {order.note === null ? null : (
                <div className="property-item">
                  <dt>{labelFor("field", "work_order_note")}</dt>
                  <dd>{order.note}</dd>
                </div>
              )}
            </dl>
            {order.awaitingSettlement ? (
              <p className="production-badge is-warning" data-testid="production-settlement-notice">
                {labelFor("production_badge", "awaiting_settlement")}
              </p>
            ) : null}
            {order.paused ? (
              <p className="production-badge is-danger" data-testid="production-paused-notice">
                {labelFor("job_card_state", "paused")}
                {order.pauseReason === null ? null : ` · ${order.pauseReason}`}
              </p>
            ) : null}
          </div>

          <div className="production-group">
            <table className="production-table" data-testid="production-stages">
              <thead>
                <tr>
                  <th scope="col">{labelFor("entity", "job_card")}</th>
                  <th scope="col" className="num">{labelFor("field", "stage_total")}</th>
                  <th scope="col" className="num">{labelFor("field", "quantity")}</th>
                  <th scope="col" className="center">{labelFor("field", "status")}</th>
                  <th scope="col" className="num">{labelFor("field", "scrap_kg")}</th>
                </tr>
              </thead>
              <tbody>
                {order.stages.map((stage) => (
                  <tr key={stage.id} data-testid={`production-stage-${stage.stage}`}>
                    <td>{labelFor("work_step", stage.stage)}</td>
                    <td className="num">{formatQuantity(stage.outputQuantity, order.unit)}</td>
                    <td className="num">
                      {stage.targetQuantity === null ? "—" : formatQuantity(stage.targetQuantity, order.unit)}
                    </td>
                    <td className="center">
                      <span className={`production-pill ${stage.done ? "is-success" : "is-muted"}`}>
                        {stage.done
                          ? labelFor("job_card_state", "finished")
                          : stage.outputQuantity > 0
                            ? labelFor("work_order_state", "in_progress")
                            : labelFor("production_badge", "waiting")}
                      </span>
                    </td>
                    <td className="num" data-testid={`production-stage-scrap-${stage.stage}`}>
                      {stage.scrapQuantity === null ? "—" : formatQuantity(stage.scrapQuantity, "kg")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {canReport ? (
              <>
                <form
                  className="production-form"
                  data-testid="production-stage-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    onAddOutput(String(data.get("stage") ?? activeStage), Number(data.get("quantity") ?? 0));
                  }}
                >
                  <select
                    name="stage"
                    data-testid="production-stage-select"
                    aria-label={labelFor("entity", "job_card")}
                    value={activeStage}
                    onChange={(event) => setEntryStage(event.target.value)}
                  >
                    {openStages.map((stage) => (
                      <option key={stage.id} value={stage.stage}>
                        {labelFor("work_step", stage.stage)}
                      </option>
                    ))}
                  </select>
                  <input
                    name="quantity"
                    data-testid="production-stage-output"
                    aria-label={labelFor("field", "stage_output")}
                    placeholder={labelFor("field", "stage_output")}
                    inputMode="decimal"
                  />
                  <button type="submit" className="button button--secondary" data-testid="production-stage-add">
                    {labelFor("action", "record_stage_output")}
                  </button>
                </form>

                {rights.complete ? (
                  <form
                    className="production-form"
                    data-testid="production-complete-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const data = new FormData(event.currentTarget);
                      onCompleteStage(String(data.get("stage") ?? activeStage), {
                        kind: String(data.get("scrapKind") ?? SCRAP_KINDS[0]),
                        quantity: Number(data.get("scrapQuantity") ?? 0),
                      });
                    }}
                  >
                    <select
                      name="stage"
                      data-testid="production-complete-stage"
                      aria-label={labelFor("entity", "job_card")}
                      defaultValue={activeStage}
                    >
                      {openStages.map((stage) => (
                        <option key={stage.id} value={stage.stage}>
                          {labelFor("work_step", stage.stage)}
                        </option>
                      ))}
                    </select>
                    <select
                      name="scrapKind"
                      data-testid="production-complete-kind"
                      aria-label={labelFor("field", "scrap_kg")}
                      defaultValue={SCRAP_KINDS[0]}
                    >
                      {SCRAP_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {labelFor("scrap_kind", kind)}
                        </option>
                      ))}
                    </select>
                    <input
                      name="scrapQuantity"
                      data-testid="production-complete-kg"
                      aria-label={labelFor("field", "scrap_kg")}
                      placeholder={labelFor("field", "scrap_kg")}
                      inputMode="decimal"
                    />
                    <button type="submit" className="button button--primary" data-testid="production-stage-complete">
                      {labelFor("action", "complete_stage")}
                    </button>
                  </form>
                ) : null}

              </>
            ) : null}

            {canCorrect ? (
              <form
                className="production-form"
                data-testid="production-correct-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  onCorrectOutput(String(data.get("stage") ?? correctStage), Number(data.get("quantity") ?? 0));
                }}
              >
                <select
                  name="stage"
                  data-testid="production-correct-stage"
                  aria-label={labelFor("entity", "job_card")}
                  defaultValue={correctStage}
                >
                  {order.stages.map((stage) => (
                    <option key={stage.id} value={stage.stage}>
                      {labelFor("work_step", stage.stage)}
                    </option>
                  ))}
                </select>
                <input
                  name="quantity"
                  data-testid="production-correct-output"
                  aria-label={labelFor("field", "stage_total")}
                  placeholder={labelFor("field", "stage_total")}
                  inputMode="decimal"
                />
                <button type="submit" className="button button--secondary" data-testid="production-correct-submit">
                  {labelFor("action", "correct_step")}
                </button>
              </form>
            ) : null}
          </div>

          {rights.priority || rights.pause ? (
            <div className="production-group">
              <div className="production-form">
                {rights.priority ? (
                  <button
                    type="button"
                    className="button button--secondary"
                    data-testid="production-priority"
                    disabled={pending}
                    onClick={() => onSetPriority(!order.priority)}
                  >
                    {order.priority
                      ? labelFor("action", "clear_priority")
                      : labelFor("action", "mark_priority")}
                  </button>
                ) : null}
                {rights.pause && running ? (
                  order.paused ? (
                    <button
                      type="button"
                      className="button button--secondary"
                      data-testid="production-resume"
                      disabled={pending}
                      onClick={onResume}
                    >
                      {labelFor("action", "resume_work_order")}
                    </button>
                  ) : (
                    <form
                      className="production-form"
                      data-testid="production-pause-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        onPause(String(data.get("reason") ?? ""));
                      }}
                    >
                      <input
                        name="reason"
                        data-testid="production-pause-reason"
                        aria-label={labelFor("field", "pause_reason")}
                        placeholder={labelFor("field", "pause_reason")}
                      />
                      <button type="submit" className="button button--secondary" data-testid="production-pause-submit">
                        {labelFor("action", "pause_work_order")}
                      </button>
                    </form>
                  )
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="production-group">
            <table className="production-table" data-testid="production-materials">
              <thead>
                <tr>
                  <th scope="col">{labelFor("field", "material_name")}</th>
                  <th scope="col" className="num">{labelFor("field", "planned_quantity")}</th>
                  <th scope="col" className="num">{labelFor("field", "issued_quantity")}</th>
                  <th scope="col" className="num">{labelFor("field", "returned_quantity")}</th>
                </tr>
              </thead>
              <tbody>
                {order.materials.map((line) => (
                  <tr key={line.id} data-testid={`production-material-${line.materialId}`}>
                    <td>{line.name}</td>
                    <td className="num">
                      {order.canApprove ? (
                        <input
                          className="production-num-input"
                          data-testid={`production-material-qty-${line.materialId}`}
                          aria-label={labelFor("field", "planned_quantity")}
                          placeholder={labelFor("field", "planned_quantity")}
                          defaultValue={String(line.plannedQuantity)}
                          inputMode="decimal"
                          name={`qty-${line.materialId}`}
                          form="production-material-form"
                        />
                      ) : (
                        <>
                          {String(line.plannedQuantity)}{" "}
                          <span className="production-unit">{unitText(line.unit)}</span>
                        </>
                      )}
                    </td>
                    <td className="num">
                      {String(line.issuedQuantity)} <span className="production-unit">{unitText(line.unit)}</span>
                    </td>
                    <td className="num">
                      {String(line.returnedQuantity)} <span className="production-unit">{unitText(line.unit)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {order.canApprove && rights.create ? (
              <form
                id="production-material-form"
                data-testid="production-material-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  onSaveMaterials(
                    order.materials.map((line) => ({
                      materialId: line.materialId,
                      quantity: Number(data.get(`qty-${line.materialId}`) ?? line.plannedQuantity),
                    })),
                  );
                }}
              >
                <button type="submit" className="button button--secondary" data-testid="production-material-save">
                  {labelFor("action", "save_materials")}
                </button>
              </form>
            ) : null}
          </div>

          {running && rights.create ? (
            <div className="production-group">
              <form
                className="production-form"
                data-testid="production-issue-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  onIssue({
                    materialId: String(data.get("materialId") ?? ""),
                    quantity: Number(data.get("quantity") ?? 0),
                  });
                }}
              >
                <select
                  name="materialId"
                  data-testid="production-issue-material"
                  aria-label={labelFor("entity", "material")}
                  defaultValue=""
                >
                  <option value="">{labelFor("action", "pick_material")}</option>
                  {materials.map((material) => (
                    <option key={material.id} value={material.id}>
                      {`${material.name} (${material.unit})`}
                    </option>
                  ))}
                </select>
                <input
                  name="quantity"
                  data-testid="production-issue-qty"
                  aria-label={labelFor("field", "quantity")}
                  placeholder={labelFor("field", "quantity")}
                  inputMode="decimal"
                />
                <button type="submit" className="button button--secondary" data-testid="production-issue-submit">
                  {labelFor("action", "issue_material")}
                </button>
              </form>
            </div>
          ) : null}

          <div className="production-group">
            <table className="production-table" data-testid="production-issues">
              <thead>
                <tr>
                  <th scope="col">{labelFor("field", "date")}</th>
                  <th scope="col">{labelFor("field", "status")}</th>
                  <th scope="col">{labelFor("field", "material_name")}</th>
                  <th scope="col" className="num">{labelFor("field", "quantity")}</th>
                </tr>
              </thead>
              <tbody>
                {order.issues.length === 0 ? (
                  <tr>
                    <td colSpan={4}>{labelFor("empty", "list")}</td>
                  </tr>
                ) : (
                  order.issues.map((issue) => (
                    <tr key={issue.id}>
                      <td>
                        <SmartDate at={issue.createdAt} />
                      </td>
                      <td>{labelFor("stock_move", issue.kind === "issue" ? "issue" : "issue_return")}</td>
                      <td>{issue.name}</td>
                      <td className="num">{formatQuantity(issue.quantity, issue.unit)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {order.history.length === 0 ? null : (
            <div className="production-group">
              <table className="production-table" data-testid="production-history">
                <thead>
                  <tr>
                    <th scope="col">{labelFor("field", "date")}</th>
                    <th scope="col">{labelFor("field", "status")}</th>
                    <th scope="col">{labelFor("field", "work_order_note")}</th>
                  </tr>
                </thead>
                <tbody>
                  {order.history.map((entry, index) => (
                    <tr key={`${entry.field}-${String(index)}`} data-testid="production-history-row">
                      <td>
                        <SmartDate at={entry.at} />
                      </td>
                      <td>{historyLabel(entry.field)}</td>
                      <td>{historyValue(entry)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {error === "" ? null : (
            <p role="alert" className="production-alert" data-testid="production-alert">
              {error}
            </p>
          )}
        </div>
        {hasFooterAction ? (
          <div className="drawer-footer">
            {showCancel ? (
              <button
                type="button"
                className="button button--secondary"
                data-testid="production-cancel"
                disabled={pending}
                onClick={onCancelOrder}
              >
                {labelFor("action", "cancel_work_order")}
              </button>
            ) : null}
            <div className="drawer-footer__actions">
              {showApprove ? (
                <button
                  type="button"
                  className="button button--primary"
                  data-testid="production-approve"
                  disabled={pending}
                  onClick={onApprove}
                >
                  {labelFor("action", "approve_work_order")}
                </button>
              ) : null}
              {showClose ? (
                <button
                  type="button"
                  className="button button--primary"
                  data-testid="production-close"
                  disabled={pending}
                  onClick={onCloseOrder}
                >
                  {labelFor("action", "close_work_order")}
                </button>
              ) : null}
              {showRework ? (
                <button
                  type="button"
                  className="button button--secondary"
                  data-testid="production-rework"
                  disabled={pending}
                  onClick={onRework}
                >
                  {labelFor("action", "rework")}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}
