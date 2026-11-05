import type { ChangeRecord } from "../../platform/public.ts";
import { EMPLOYEE_LABEL, LABEL as ACCESS_LABEL } from "../../access/public.ts";
import type { CatalogActionData } from "./catalog-action.ts";
import { STATUS_LABEL, TERM } from "./labels.ts";

export function ActionStrip({ actionData }: { actionData: CatalogActionData }) {
  if (actionData.unlock !== undefined) {
    return (
      <p
        className={actionData.unlock === "done" ? "strip strip--success" : "strip"}
        role="status"
        data-testid="unlock-result"
      >
        <code className="code">
          {actionData.unlock === "done" ? EMPLOYEE_LABEL.unlock_done : EMPLOYEE_LABEL.unlock_not_locked}
        </code>
      </p>
    );
  }
  if (actionData.status >= 200 && actionData.status < 300) {
    return (
      <>
        <p className="strip strip--success" role="status" data-testid="action-strip">
          <code className="code">{actionData.code ?? actionData.status}</code>
          {actionData.partnerStatus === "inactive" ? <span>{STATUS_LABEL.inactive}</span> : null}
        </p>
        {actionData.priceRefused ? (
          <p className="strip" role="status" data-testid="price-refused">
            {TERM.price_refused}
          </p>
        ) : null}
      </>
    );
  }
  if (actionData.status === 403) {
    return (
      <p className="strip strip--danger" role="status" data-testid="action-strip">
        {ACCESS_LABEL.no_permission} <code className="code">{actionData.status}</code>
      </p>
    );
  }
  return (
    <p className="strip strip--danger" role="status" data-testid="action-strip">
      <code className="code">{actionData.error ?? actionData.status}</code>
    </p>
  );
}

export function ChangeLog({ history }: { history: ChangeRecord[] | undefined }) {
  if (history === undefined || history.length === 0) return null;
  return (
    <ul className="catalog-history" data-testid="change-log">
      {history.map((record, index) => (
        <li key={`${record.field}:${index}`} data-testid="change-log-row">
          <span>{record.actorName ?? "—"}</span>
          <code className="code">{record.field}</code>
          <span>{record.before ?? "—"}</span>
          <span>→</span>
          <span>{record.after ?? "—"}</span>
        </li>
      ))}
    </ul>
  );
}
