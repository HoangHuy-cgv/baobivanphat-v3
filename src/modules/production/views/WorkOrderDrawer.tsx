import { labelFor } from "../../../labels/index.ts";
import { Drawer, SmartDate } from "../../platform/public.ts";
import { formatQuantity, unitText } from "./format.ts";
import type { MaterialOption, WorkOrderView } from "./types.ts";

const SCRAP_KINDS = ["laminated_film", "mono_film", "blown_plastic"] as const;

function stateTone(state: WorkOrderView["state"]): string {
  if (state === "done") return "is-success";
  if (state === "cancel") return "is-danger";
  if (state === "in_progress") return "is-active";
  return "is-muted";
}

export function WorkOrderDrawer({
  order,
  materials,
  onClose,
  onApprove,
  onSaveMaterials,
  onReportStep,
  onCorrectStep,
  onIssue,
  onCloseOrder,
  onCancelOrder,
  onRework,
  error,
  pending,
}: {
  order: WorkOrderView;
  materials: MaterialOption[];
  onClose: () => void;
  onApprove: () => void;
  onSaveMaterials: (lines: { materialId: string; quantity: number }[]) => void;
  onReportStep: (stepId: string, payload: { goodQuantity: number; machine: string; scrap: { kind: string; quantity: number }[] }) => void;
  onCorrectStep: (stepId: string, goodQuantity: number) => void;
  onIssue: (payload: { materialId: string; quantity: number; note?: string }) => void;
  onCloseOrder: () => void;
  onCancelOrder: () => void;
  onRework: () => void;
  error: string;
  pending: boolean;
}) {
  const openSteps = order.steps.filter((step) => step.state === "open");
  const doneSteps = order.steps.filter((step) => step.state === "done");

  return (
    <Drawer
      isOpen
      title={order.code}
      status={
        <span className={`production-pill ${stateTone(order.state)}`} data-testid="production-view-pill">
          {labelFor("work_order_state", order.state)}
        </span>
      }
      onClose={onClose}
    >
      <div className="drawer-view">
        <div className="drawer-view__body">
          <section className="drawer-section">
            <dl className="property-list">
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
          </section>

          <section className="drawer-section">
            <h4 className="drawer-section__title">{labelFor("entity", "material")}</h4>
            <table className="production-table" data-testid="production-materials">
              <thead>
                <tr>
                  <th>{labelFor("field", "material_name")}</th>
                  <th className="num">{labelFor("field", "planned_quantity")}</th>
                  <th className="num">{labelFor("field", "issued_quantity")}</th>
                  <th className="num">{labelFor("field", "returned_quantity")}</th>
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
            {order.canApprove ? (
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
          </section>

          <section className="drawer-section">
            <h4 className="drawer-section__title">{labelFor("entity", "job_card")}</h4>
            <table className="production-table" data-testid="production-steps">
              <thead>
                <tr>
                  <th>{labelFor("entity", "job_card")}</th>
                  <th>{labelFor("field", "machine")}</th>
                  <th className="num">{labelFor("field", "good_quantity")}</th>
                  <th className="num">{labelFor("field", "scrap_kg")}</th>
                  <th className="center">{labelFor("field", "waste_warning")}</th>
                  <th className="center">{labelFor("field", "status")}</th>
                </tr>
              </thead>
              <tbody>
                {order.steps.map((step) => {
                  const scrap = step.scraps.reduce((total, entry) => total + entry.quantity, 0);
                  return (
                    <tr key={step.id} data-testid={`production-step-${step.step}`}>
                      <td>{labelFor("work_step", step.step as "cut")}</td>
                      <td>{step.machine ?? "—"}</td>
                      <td className="num">{step.state === "done" ? String(step.goodQuantity) : "—"}</td>
                      <td className="num">{step.scrapRecorded ? `${String(scrap)} kg` : "—"}</td>
                      <td className="center" data-testid="production-step-warning">
                        {step.wasteWarning ? labelFor("field", "waste_warning") : "—"}
                      </td>
                      <td className="center">
                        <span className={`production-pill ${step.state === "done" ? "is-success" : "is-muted"}`}>
                          {labelFor("job_card_state", step.state === "done" ? "finished" : "open")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {openSteps.length > 0 && (order.state === "ready" || order.state === "in_progress") ? (
              <form
                className="production-form"
                data-testid="production-report-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  onReportStep(String(data.get("step") ?? ""), {
                    goodQuantity: Number(data.get("good") ?? 0),
                    machine: String(data.get("machine") ?? ""),
                    scrap: SCRAP_KINDS.map((kind) => ({
                      kind,
                      quantity: Number(data.get(`scrap-${kind}`) ?? 0),
                    })),
                  });
                }}
              >
                <label className="production-field">
                  <span>{labelFor("entity", "job_card")}</span>
                  <select name="step" data-testid="production-report-step" defaultValue={openSteps[0]?.id ?? ""}>
                    {openSteps.map((step) => (
                      <option key={step.id} value={step.id}>
                        {labelFor("work_step", step.step as "cut")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="production-field">
                  <span>{labelFor("field", "machine")}</span>
                  <input name="machine" data-testid="production-report-machine" />
                </label>
                <label className="production-field">
                  <span>{labelFor("field", "good_quantity")}</span>
                  <input name="good" data-testid="production-report-good" inputMode="decimal" defaultValue="0" />
                </label>
                {SCRAP_KINDS.map((kind) => (
                  <label className="production-field" key={kind}>
                    <span>{labelFor("scrap_kind", kind)}</span>
                    <input
                      name={`scrap-${kind}`}
                      data-testid={`production-scrap-${kind}`}
                      inputMode="decimal"
                      defaultValue="0"
                    />
                  </label>
                ))}
                <button type="submit" className="button button--secondary" data-testid="production-report-submit">
                  {labelFor("action", "report_step")}
                </button>
              </form>
            ) : null}
            {doneSteps.length > 0 ? (
              <form
                className="production-form"
                data-testid="production-correct-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  onCorrectStep(String(data.get("step") ?? ""), Number(data.get("good") ?? 0));
                }}
              >
                <label className="production-field">
                  <span>{labelFor("entity", "job_card")}</span>
                  <select name="step" data-testid="production-correct-step" defaultValue={doneSteps[0]?.id ?? ""}>
                    {doneSteps.map((step) => (
                      <option key={step.id} value={step.id}>
                        {labelFor("work_step", step.step as "cut")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="production-field">
                  <span>{labelFor("field", "good_quantity")}</span>
                  <input name="good" data-testid="production-correct-good" inputMode="decimal" defaultValue="0" />
                </label>
                <button type="submit" className="button button--secondary" data-testid="production-correct-submit">
                  {labelFor("action", "correct_step")}
                </button>
              </form>
            ) : null}
          </section>

          {order.state === "ready" || order.state === "in_progress" ? (
            <section className="drawer-section">
              <h4 className="drawer-section__title">{labelFor("action", "issue_material")}</h4>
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
                <label className="production-field">
                  <span>{labelFor("entity", "material")}</span>
                  <select name="materialId" data-testid="production-issue-material" defaultValue="">
                    <option value="">—</option>
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {`${material.name} (${material.unit})`}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="production-field">
                  <span>{labelFor("field", "quantity")}</span>
                  <input name="quantity" data-testid="production-issue-qty" inputMode="decimal" defaultValue="0" />
                </label>
                <button type="submit" className="button button--secondary" data-testid="production-issue-submit">
                  {labelFor("action", "issue_material")}
                </button>
              </form>
            </section>
          ) : null}

          <section className="drawer-section">
            <h4 className="drawer-section__title">{labelFor("field", "issued_quantity")}</h4>
            <table className="production-table" data-testid="production-issues">
              <thead>
                <tr>
                  <th>{labelFor("field", "date")}</th>
                  <th>{labelFor("field", "status")}</th>
                  <th>{labelFor("field", "material_name")}</th>
                  <th className="num">{labelFor("field", "quantity")}</th>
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
          </section>

          {error === "" ? null : (
            <p role="alert" className="production-alert" data-testid="production-alert">
              {error}
            </p>
          )}
        </div>
        <div className="drawer-footer">
          {order.canCancel ? (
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
            {order.canApprove ? (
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
            {order.canClose ? (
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
            {order.state === "done" && order.salesOrderLineId !== null ? (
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
      </div>
    </Drawer>
  );
}
