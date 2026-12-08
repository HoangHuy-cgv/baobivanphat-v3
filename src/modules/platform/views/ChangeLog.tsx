import type { ChangeRecord } from "../public.ts";

export function ChangeLog({
  history,
}: {
  history: ChangeRecord[] | undefined;
}) {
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
