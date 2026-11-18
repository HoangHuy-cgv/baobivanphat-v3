import { useState } from "react";
import { useActionData, useLoaderData, useNavigate, useNavigation, useSearchParams } from "react-router";

import { ScreenRefusal } from "../../access/public.ts";
import { labelFor } from "../../../labels/index.ts";
import { SearchField } from "../../platform/public.ts";
import { postedAmount, TIME_SPAN_IDS, type TimeSpan } from "../../cash/public.ts";
import { composeContext } from "./commands.ts";
import { BlowingTable } from "./blowing/Table.tsx";
import { BlowingDrawer } from "./blowing/Drawer.tsx";
import { ComposeForm } from "./compose/Form.tsx";
import { LedgerDrawer } from "./ledger/Drawer.tsx";
import { LedgerTable } from "./ledger/Table.tsx";
import { assemble, decodeLens, href, resolve, type MoneyRoute } from "./lens.ts";
import { LEDGER_FILTERS, MONEY_TABS, TIME_SPAN_LABEL, formatDong, moneyErrorLabel, stateLabel } from "./labels.ts";
import { moneyAction, moneyLoader } from "./post.ts";
import { ReceivableTable } from "./receivable/Table.tsx";

export default function MoneyPage() {
  const desk = useLoaderData<typeof moneyLoader>();
  const actionData = useActionData<typeof moneyAction>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const navigation = useNavigation();
  const [query, setQuery] = useState("");
  const [span, setSpan] = useState<TimeSpan>("all");
  const [openPartnerId, setOpenPartnerId] = useState<string | null>(null);
  const route = decodeLens(params);
  const lens = assemble(route, { query, openPartnerId });
  const resolved = resolve(desk, lens, new Date(), span);
  const submitting = navigation.state !== "idle";
  const error = actionData?.error ?? null;

  function go(next: MoneyRoute) {
    navigate(href(next));
  }

  if (desk.screen === "refused" || resolved.surface === "refused") {
    return <ScreenRefusal screen="money" />;
  }

  const selected = resolved.surface === "ledger" ? resolved.kind : resolved.surface;

  function openTab(id: (typeof MONEY_TABS)[number]["id"]) {
    setOpenPartnerId(null);
    if (id === "receivable") {
      go({ surface: "receivable" });
      return;
    }
    if (id === "blowing") {
      go({
        surface: "blowing",
        month: route.surface === "blowing" ? route.month : null,
        focus: { mode: "shut" },
      });
      return;
    }
    go({ surface: "ledger", kind: id, state: "all", focus: { mode: "shut" } });
  }

  const cards = [
    {
      id: "receivable" as const,
      tone: "debt",
      amount: desk.board.receivables.total,
      caption: "Tổng phải thu",
    },
    {
      id: "receive" as const,
      tone: "in",
      amount: postedAmount(desk.board.vouchers, "receive"),
      caption: stateLabel("posted"),
    },
    {
      id: "pay" as const,
      tone: "out",
      amount: postedAmount(desk.board.vouchers, "pay"),
      caption: stateLabel("posted"),
    },
    {
      id: "blowing" as const,
      tone: "fund",
      amount: desk.board.blowing.fund,
      caption: labelFor("accounting_unit", "blowing_fund"),
    },
  ];

  return (
    <main className="page money-page">
      <div className="money-filter">
        <div className="money-span" role="group" aria-label="Khoảng thời gian">
          {TIME_SPAN_IDS.map((id) => (
            <button
              key={id}
              type="button"
              className="money-span__chip"
              aria-pressed={span === id}
              onClick={() => setSpan(id)}
            >
              {TIME_SPAN_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="money-filter__tools">
          <SearchField
            testId="money-search"
            searchLabel="Tìm kiếm"
            placeholder="Tìm kiếm"
            query={query}
            onQuery={setQuery}
          />
          {resolved.surface === "ledger" ? (
            <div className="seg-group" role="group" aria-label={labelFor("field", "status")}>
              {LEDGER_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  className="seg-btn"
                  aria-pressed={resolved.state === filter.id}
                  onClick={() =>
                    go({
                      surface: "ledger",
                      kind: resolved.kind,
                      state: filter.id,
                      focus: { mode: "shut" },
                    })
                  }
                >
                  {filter.label}
                </button>
              ))}
            </div>
          ) : null}
          {resolved.surface === "ledger" ? (
            <button
              type="button"
              className="button button--primary"
              data-testid={resolved.kind === "receive" ? "money-open-receive" : "money-open-pay"}
              onClick={() =>
                go({
                  surface: "ledger",
                  kind: resolved.kind,
                  state: resolved.state,
                  focus: {
                    mode: "compose",
                    document: resolved.kind === "receive" ? "receive" : "pay",
                  },
                })
              }
            >
              {resolved.kind === "receive"
                ? labelFor("action", "create_receive_voucher")
                : labelFor("action", "create_pay_voucher")}
            </button>
          ) : null}
        </div>
      </div>
      <div className="money-kpis" role="tablist" aria-label={labelFor("screen", "money")}>
        {cards.map((card) => {
          const tab = MONEY_TABS.find((item) => item.id === card.id);
          if (tab === undefined) return null;
          return (
            <button
              key={card.id}
              type="button"
              role="tab"
              className="money-kpi"
              data-tone={card.tone}
              aria-selected={selected === card.id}
              data-testid={tab.testId}
              onClick={() => openTab(card.id)}
            >
              <span className="money-kpi__label">{tab.label}</span>
              <span
                className="money-kpi__value"
                data-testid={card.id === "receivable" ? "money-total-receivable" : undefined}
                aria-label={`${card.caption} ${formatDong(card.amount)}`}
              >
                {formatDong(card.amount)}
              </span>
            </button>
          );
        })}
      </div>
      {error !== null && !drawerOpen(resolved) ? (
        <p className="strip strip--danger" role="alert">
          {moneyErrorLabel(error)}
        </p>
      ) : null}
      {resolved.surface === "ledger" && resolved.focus.mode === "moved" ? (
        <p className="strip" data-testid="money-moved">{`Chuyển quỹ ${resolved.focus.code}`}</p>
      ) : null}
      {resolved.surface === "receivable" ? (
        <ReceivableTable
          lines={resolved.lines}
          query={resolved.query}
          openPartnerId={resolved.openPartnerId}
          onToggle={setOpenPartnerId}
        />
      ) : null}
      {resolved.surface === "ledger" ? (
        <LedgerTable
          kind={resolved.kind}
          rows={resolved.rows}
          query={resolved.query}
          onOpen={(voucherId) =>
            go({
              surface: "ledger",
              kind: resolved.kind,
              state: resolved.state,
              focus: { mode: "view", voucherId },
            })
          }
        />
      ) : null}
      {resolved.surface === "blowing" ? (
        <BlowingTable
          month={resolved.month}
          months={resolved.months}
          totals={resolved.totals}
          rows={resolved.rows}
          onMonth={(month) => go({ surface: "blowing", month, focus: { mode: "shut" } })}
          onOpen={(voucherId) =>
            go({ surface: "blowing", month: resolved.month, focus: { mode: "view", voucherId } })
          }
        />
      ) : null}
      {resolved.surface === "ledger" && resolved.focus.mode === "view" ? (
        <LedgerDrawer
          key={resolved.focus.row.id}
          focus={resolved.focus}
          submitting={submitting}
          error={error}
          onClose={() =>
            go({ surface: "ledger", kind: resolved.kind, state: resolved.state, focus: { mode: "shut" } })
          }
        />
      ) : null}
      {resolved.surface === "ledger" && resolved.focus.mode === "compose" ? (
        <ComposeForm
          document={resolved.focus.document}
          kind={resolved.kind}
          state={resolved.state}
          ctx={composeContext(desk)}
          submitting={submitting}
          error={error}
          onClose={() =>
            go({ surface: "ledger", kind: resolved.kind, state: resolved.state, focus: { mode: "shut" } })
          }
          onRoute={go}
        />
      ) : null}
      {resolved.surface === "blowing" && resolved.focus.mode === "view" ? (
        <BlowingDrawer
          key={resolved.focus.row.id}
          focus={resolved.focus}
          submitting={submitting}
          error={error}
          onClose={() => go({ surface: "blowing", month: resolved.month, focus: { mode: "shut" } })}
        />
      ) : null}
    </main>
  );
}

function drawerOpen(resolved: { surface: "receivable" | "ledger" | "blowing"; focus?: { mode: string } }): boolean {
  if (resolved.surface === "receivable" || resolved.focus === undefined) return false;
  return resolved.focus.mode === "view" || resolved.focus.mode === "compose";
}
