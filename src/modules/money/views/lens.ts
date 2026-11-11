import {
  blowingActions,
  filterLedger,
  inSpan,
  ledgerActions,
  narrowPartners,
  ordersForPartner,
  receivableLines,
  sliceBlowing,
  type BlowingAction,
  type BlowingLine,
  type LedgerAction,
  type LedgerFilter,
  type LedgerRow,
  type MoneyRole,
  type ReceivableLine,
  type TimeSpan,
} from "../model/board.ts";
import type { VoucherKind } from "../model/voucher.ts";
import { VOUCHER_STATES } from "../model/voucher.ts";
import type { MoneyDesk } from "./decode.ts";
import { blowingGrid, ledgerGrid, ledgerSubject, type GridField } from "./labels.ts";

export type ComposeDocument = "receive" | "pay" | "refund" | "transfer";

export type LedgerFocus =
  | { mode: "shut" }
  | { mode: "view"; voucherId: string }
  | { mode: "compose"; document: ComposeDocument }
  | { mode: "moved"; code: string };

export type MoneyRoute =
  | { surface: "receivable" }
  | {
      surface: "ledger";
      kind: VoucherKind;
      state: LedgerFilter;
      focus: LedgerFocus;
    }
  | {
      surface: "blowing";
      month: string | null;
      focus: { mode: "shut" } | { mode: "view"; voucherId: string };
    };

export type MoneyLens =
  | { surface: "receivable"; query: string; openPartnerId: string | null }
  | {
      surface: "ledger";
      kind: VoucherKind;
      query: string;
      state: LedgerFilter;
      focus: LedgerFocus;
    }
  | {
      surface: "blowing";
      month: string | null;
      focus: { mode: "shut" } | { mode: "view"; voucherId: string };
    };

const LEDGER_KINDS = ["receive", "pay"] as const;
const COMPOSE_DOCUMENTS = ["receive", "pay", "refund", "transfer"] as const;
const KNOWN_STATES = ["all", ...VOUCHER_STATES] as const;

function knownState(raw: string | null): LedgerFilter | null {
  if (raw === null) return "all";
  for (const state of KNOWN_STATES) {
    if (raw === state) return state;
  }
  return null;
}

function knownKind(raw: string | null): VoucherKind | null {
  for (const kind of LEDGER_KINDS) {
    if (raw === kind) return kind;
  }
  return null;
}

function knownDocument(raw: string | null): ComposeDocument | null {
  for (const document of COMPOSE_DOCUMENTS) {
    if (raw === document) return document;
  }
  return null;
}

function monthParam(raw: string | null): string | null {
  if (raw === null || !/^\d{4}-\d{2}$/.test(raw)) return null;
  return raw;
}

function ledgerFocus(params: URLSearchParams): LedgerFocus {
  const moved = params.get("moved");
  if (moved !== null && moved !== "") return { mode: "moved", code: moved };
  const document = knownDocument(params.get("compose"));
  if (document !== null) return { mode: "compose", document };
  const open = params.get("open");
  if (open !== null && open !== "") return { mode: "view", voucherId: open };
  return { mode: "shut" };
}

export function decodeLens(params: URLSearchParams): MoneyRoute {
  const tab = params.get("tab");
  if (tab === null) {
    const rawStatus = params.get("status");
    if (rawStatus === null) return { surface: "receivable" };
    const state = knownState(rawStatus);
    if (state === null) return { surface: "receivable" };
    return { surface: "ledger", kind: "receive", state, focus: ledgerFocus(params) };
  }
  if (tab === "receivable") return { surface: "receivable" };
  if (tab === "blowing") {
    const open = params.get("open");
    return {
      surface: "blowing",
      month: monthParam(params.get("month")),
      focus: open !== null && open !== "" ? { mode: "view", voucherId: open } : { mode: "shut" },
    };
  }
  const kind = knownKind(tab);
  if (kind === null) return { surface: "receivable" };
  return {
    surface: "ledger",
    kind,
    state: knownState(params.get("status")) ?? "all",
    focus: ledgerFocus(params),
  };
}

function withQuery(path: string, query: URLSearchParams): string {
  const text = query.toString();
  return text === "" ? path : `${path}?${text}`;
}

export function href(route: MoneyRoute): string {
  if (route.surface === "receivable") return "/money";
  const query = new URLSearchParams();
  if (route.surface === "blowing") {
    query.set("tab", "blowing");
    if (route.month !== null) query.set("month", route.month);
    if (route.focus.mode === "view") query.set("open", route.focus.voucherId);
    return withQuery("/money", query);
  }
  query.set("tab", route.kind);
  if (route.state !== "all") query.set("status", route.state);
  if (route.focus.mode === "moved") query.set("moved", route.focus.code);
  else if (route.focus.mode === "compose") query.set("compose", route.focus.document);
  else if (route.focus.mode === "view") query.set("open", route.focus.voucherId);
  return withQuery("/money", query);
}

export function assemble(
  route: MoneyRoute,
  local: { query: string; openPartnerId: string | null },
): MoneyLens {
  if (route.surface === "receivable") {
    return { surface: "receivable", query: local.query, openPartnerId: local.openPartnerId };
  }
  if (route.surface === "blowing") return route;
  return { ...route, query: local.query };
}

export type ResolvedLedgerFocus =
  | { mode: "shut" }
  | { mode: "moved"; code: string }
  | { mode: "missing" }
  | { mode: "compose"; document: ComposeDocument }
  | {
      mode: "view";
      row: LedgerRow;
      subject: string;
      grid: readonly GridField[];
      actions: readonly LedgerAction[];
    };

export type ResolvedBlowingFocus =
  | { mode: "shut" }
  | { mode: "missing" }
  | {
      mode: "view";
      row: BlowingLine;
      grid: readonly GridField[];
      actions: readonly BlowingAction[];
    };

export type ResolvedLens =
  | { surface: "refused" }
  | {
      surface: "receivable";
      query: string;
      total: number;
      openPartnerId: string | null;
      lines: readonly ReceivableLine[];
    }
  | {
      surface: "ledger";
      kind: "receive" | "pay";
      query: string;
      state: LedgerFilter;
      role: MoneyRole;
      rows: readonly LedgerRow[];
      focus: ResolvedLedgerFocus;
    }
  | {
      surface: "blowing";
      month: string;
      months: readonly string[];
      totals: { revenue: number; expense: number; result: number; fund: number };
      rows: readonly BlowingLine[];
      focus: ResolvedBlowingFocus;
    };

function resolveLedgerFocus(
  desk: Extract<MoneyDesk, { screen: "open" }>,
  focus: LedgerFocus,
): ResolvedLedgerFocus {
  if (focus.mode === "shut" || focus.mode === "moved" || focus.mode === "compose") return focus;
  const row = desk.board.vouchers.find((item) => item.id === focus.voucherId);
  if (row === undefined) return { mode: "missing" };
  const orders =
    row.partnerId === null ? [] : ordersForPartner(desk.board.receivables.partners, row.partnerId);
  return {
    mode: "view",
    row,
    subject: ledgerSubject(row),
    grid: ledgerGrid(row),
    actions: ledgerActions(row, desk.role, orders),
  };
}

function resolveBlowingFocus(
  rows: readonly BlowingLine[],
  focus: Extract<MoneyLens, { surface: "blowing" }>["focus"],
): ResolvedBlowingFocus {
  if (focus.mode === "shut") return focus;
  const row = rows.find((item) => item.id === focus.voucherId);
  if (row === undefined) return { mode: "missing" };
  return { mode: "view", row, grid: blowingGrid(row), actions: blowingActions(row) };
}

export function resolve(desk: MoneyDesk, lens: MoneyLens, now: Date, span: TimeSpan = "all"): ResolvedLens {
  if (desk.screen === "refused") return { surface: "refused" };
  if (lens.surface === "receivable") {
    const partners = narrowPartners(desk.board.receivables.partners, span, now);
    return {
      surface: "receivable",
      query: lens.query,
      total: desk.board.receivables.total,
      openPartnerId: lens.openPartnerId,
      lines: receivableLines(partners, lens.openPartnerId, lens.query),
    };
  }
  if (lens.surface === "blowing") {
    const slice = sliceBlowing(desk.board.blowing, lens.month, now);
    return {
      surface: "blowing",
      month: slice.month,
      months: slice.months,
      totals: slice.totals,
      rows: slice.rows.filter((row) => inSpan(row.createdAt, span, now)),
      focus: resolveBlowingFocus(desk.board.blowing.rows, lens.focus),
    };
  }
  return {
    surface: "ledger",
    kind: lens.kind,
    query: lens.query,
    state: lens.state,
    role: desk.role,
    rows: filterLedger(desk.board.vouchers, lens.kind, lens.state, lens.query).filter((row) =>
      inSpan(row.createdAt, span, now),
    ),
    focus: resolveLedgerFocus(desk, lens.focus),
  };
}
