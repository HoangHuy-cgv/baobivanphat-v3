import { useState } from "react";
import { useActionData, useLoaderData, useNavigation, useSearchParams } from "react-router";

import { ScreenRefusal } from "../../access/public.ts";
import { labelFor } from "../../../labels/index.ts";
import { SearchField } from "../../platform/public.ts";
import { composeContext } from "./commands.ts";
import { BlowingDrawer } from "./blowing/Drawer.tsx";
import { BlowingTable } from "./blowing/Table.tsx";
import { ComposeForm } from "./compose/Form.tsx";
import { resolveBlowing, type ComposeDocument } from "./lens.ts";
import { formatDong, moneyErrorLabel } from "./labels.ts";
import { blowingAction, blowingLoader } from "./post.ts";

export default function BlowingPage() {
  const desk = useLoaderData<typeof blowingLoader>();
  const actionData = useActionData<typeof blowingAction>();
  const [params, setParams] = useSearchParams();
  const navigation = useNavigation();
  const [query, setQuery] = useState("");

  if (desk.screen === "refused") {
    return <ScreenRefusal screen="blowing" />;
  }

  const submitting = navigation.state !== "idle";
  const error = actionData && "error" in actionData ? actionData.error : null;
  const monthParam = params.get("month");
  const openId = params.get("open");
  const composeParam = params.get("compose") as ComposeDocument | null;

  const focus =
    composeParam !== null
      ? ({ mode: "compose", document: composeParam } as const)
      : openId !== null && openId !== ""
        ? ({ mode: "view", voucherId: openId } as const)
        : ({ mode: "shut" } as const);

  const resolved = resolveBlowing(desk, monthParam, new Date(), focus);

  function handleMonth(nextMonth: string) {
    const next = new URLSearchParams(params);
    next.set("month", nextMonth);
    next.delete("open");
    next.delete("compose");
    setParams(next);
  }

  function handleOpen(voucherId: string) {
    const next = new URLSearchParams(params);
    next.set("open", voucherId);
    next.delete("compose");
    setParams(next);
  }

  function handleOpenCompose() {
    const next = new URLSearchParams(params);
    next.set("compose", "receive");
    next.delete("open");
    setParams(next);
  }

  function handleCloseDrawer() {
    const next = new URLSearchParams(params);
    next.delete("open");
    next.delete("compose");
    setParams(next);
  }

  function handleDocChange(doc: ComposeDocument) {
    const next = new URLSearchParams(params);
    next.set("compose", doc);
    setParams(next);
  }

  return (
    <main className="page money-page" data-testid="blowing-page">
      <div className="money-filter">
        <div className="money-span">
          <select
            className="money-month-select"
            data-testid="blowing-month"
            aria-label="Tháng"
            value={resolved.month}
            onChange={(event) => handleMonth(event.target.value)}
          >
            {resolved.months.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="money-filter__tools">
          <SearchField
            testId="blowing-search"
            searchLabel="Tìm kiếm"
            placeholder="Tìm kiếm"
            query={query}
            onQuery={setQuery}
          />
          <button
            type="button"
            className="button button--primary"
            data-testid="blowing-open-compose"
            onClick={handleOpenCompose}
          >
            {labelFor("action", "create_voucher")}
          </button>
        </div>
      </div>
      <div className="money-kpis" role="region" aria-label={labelFor("screen", "blowing")}>
        <div className="money-kpi money-kpi--static" data-tone="receivable">
          <span className="money-kpi__label">Doanh thu</span>
          <span className="money-kpi__value">{formatDong(resolved.totals.revenue)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="payable">
          <span className="money-kpi__label">Chi phí</span>
          <span className="money-kpi__value">{formatDong(resolved.totals.expense)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="cashbook">
          <span className="money-kpi__label">{labelFor("accounting_unit", "unit_result")}</span>
          <span className="money-kpi__value">{formatDong(resolved.totals.result)}</span>
        </div>
        <div className="money-kpi money-kpi--static" data-tone="accounts">
          <span className="money-kpi__label">{labelFor("accounting_unit", "blowing_fund")}</span>
          <span className="money-kpi__value">{formatDong(desk.board.blowing.fund)}</span>
        </div>
      </div>
      {error !== null && resolved.focus.mode === "shut" ? (
        <p className="strip strip--danger" role="alert">
          {moneyErrorLabel(error)}
        </p>
      ) : null}
      <BlowingTable
        rows={resolved.rows}
        query={query}
        month={resolved.month}
        onOpen={handleOpen}
      />
      {resolved.focus.mode === "view" ? (
        <BlowingDrawer
          key={resolved.focus.row.id}
          focus={resolved.focus}
          submitting={submitting}
          error={error}
          onClose={handleCloseDrawer}
        />
      ) : null}
      {resolved.focus.mode === "compose" ? (
        <ComposeForm
          document={resolved.focus.document}
          ctx={composeContext(desk)}
          submitting={submitting}
          error={error}
          defaultUnit="blowing_machine"
          onClose={handleCloseDrawer}
          onDocumentChange={handleDocChange}
        />
      ) : null}
    </main>
  );
}
