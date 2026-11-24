import { redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from "react-router";

import { loadEmployees, readScreenMe } from "../../access/public.ts";
import { apiFetch, readJson, tryReadJson } from "../../platform/public.ts";
import {
  type MoneyRole,
  type VoucherKind,
  type VoucherState,
} from "../../cash/public.ts";
import { toPartyOptions, type MoneyBoardBody, type MoneyDesk, type PartyWire } from "./types.ts";
import { decodeLens, href } from "./lens.ts";
import {
  routeAfter,
  type CommandAck,
  type MoneyActionData,
  type MoneyCommand,
} from "./commands.ts";

type VoucherEnvelope = {
  voucher: { id: string; code: string; kind: VoucherKind; state: VoucherState };
};

const COMMAND_KINDS = new Set<MoneyCommand["kind"]>([
  "create-receipt",
  "create-payment",
  "create-refund",
  "create-transfer",
  "post",
  "cancel",
  "allocate",
  "toggle-invoiced",
]);

function parseCommand(raw: FormDataEntryValue | null): MoneyCommand | null {
  if (typeof raw !== "string") return null;
  try {
    const parsed = JSON.parse(raw) as { kind?: string };
    const kind = parsed?.kind as MoneyCommand["kind"] | undefined;
    return kind !== undefined && COMMAND_KINDS.has(kind) ? (parsed as MoneyCommand) : null;
  } catch {
    return null;
  }
}

function commandPath(command: Exclude<MoneyCommand, { kind: "toggle-invoiced" }>): { path: string; body: unknown } {
  switch (command.kind) {
    case "create-receipt":
      return {
        path: "/api/money/vouchers",
        body: {
          category: command.category,
          ...(command.partnerId === null ? {} : { partnerId: command.partnerId }),
          ...(command.employeeId === null ? {} : { employeeId: command.employeeId }),
          account: command.account,
          unit: command.unit,
          amount: command.amount,
          note: command.note,
          ...(command.allocations.length === 0
            ? {}
            : {
                allocations: command.allocations.map((line) => ({
                  referenceType: "sales_order",
                  referenceId: line.orderId,
                  allocatedAmount: line.allocatedAmount,
                })),
              }),
        },
      };
    case "create-payment":
      return {
        path: "/api/money/payments",
        body: {
          category: command.category,
          account: command.account,
          unit: command.unit,
          amount: command.amount,
          note: command.note,
          ...(command.employeeId === null ? {} : { employeeId: command.employeeId }),
          ...(command.partnerId === null ? {} : { partnerId: command.partnerId }),
        },
      };
    case "create-refund":
      return {
        path: "/api/money/refunds",
        body: {
          partnerId: command.partnerId,
          voucherId: command.voucherId,
          account: command.account,
          unit: command.unit,
          amount: command.amount,
          note: command.note,
        },
      };
    case "create-transfer":
      return {
        path: "/api/money/transfers",
        body: {
          fromAccount: command.fromAccount,
          toAccount: command.toAccount,
          unit: command.unit,
          amount: command.amount,
          note: command.note,
        },
      };
    case "post":
      return { path: `/api/money/vouchers/${command.voucherId}/approve`, body: {} };
    case "cancel":
      return { path: `/api/money/vouchers/${command.voucherId}/cancel`, body: { reason: command.reason } };
    case "allocate":
      return {
        path: `/api/money/vouchers/${command.voucherId}/allocate`,
        body: { orderId: command.orderId, allocatedAmount: command.allocatedAmount },
      };
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

async function submitCommand(
  command: Exclude<MoneyCommand, { kind: "toggle-invoiced" }>,
): Promise<
  | { status: "ack"; ack: CommandAck }
  | { status: "denied"; code: string }
  | { status: "unauthorized" }
  | { status: "password" }
> {
  const target = commandPath(command);
  const response = await apiFetch(target.path, {
    method: "POST",
    json: target.body,
  });
  if (response.status === 401) return { status: "unauthorized" };
  if (response.status === 409) return { status: "password" };
  if (!response.ok) {
    const payload = await tryReadJson<{ error?: string }>(response);
    return { status: "denied", code: payload?.error ?? "invalid_voucher_state" };
  }
  if (command.kind === "create-refund") {
    const body = await readJson<VoucherEnvelope>(response);
    return {
      status: "ack",
      ack: {
        document: "voucher",
        id: body.voucher.id,
        code: body.voucher.code,
        kind: body.voucher.kind,
        state: body.voucher.state,
      },
    };
  }
  if (command.kind === "create-transfer") {
    const body = await readJson<{ transfer: { code: string } }>(response);
    return { status: "ack", ack: { document: "transfer", code: body.transfer.code } };
  }
  const body = await readJson<VoucherEnvelope>(response);
  return {
    status: "ack",
    ack: {
      document: "voucher",
      id: body.voucher.id,
      code: body.voucher.code,
      kind: body.voucher.kind,
      state: body.voucher.state,
    },
  };
}

async function loadOk(path: string): Promise<Response> {
  const response = await apiFetch(path);
  if (response.status === 401) throw redirect("/sign-in");
  if (response.status === 409) throw redirect("/change-password");
  if (!response.ok) throw new Response(null, { status: response.status });
  return response;
}

function moneyRole(role: string): MoneyRole | null {
  if (role === "director" || role === "accountant") return role;
  return null;
}

export async function moneyLoader({ request }: LoaderFunctionArgs): Promise<Response | MoneyDesk> {
  const url = new URL(request.url);
  if (url.searchParams.get("tab") === "blowing") {
    const target = new URL("/blowing", request.url);
    const month = url.searchParams.get("month");
    const open = url.searchParams.get("open");
    if (month !== null && month !== "") target.searchParams.set("month", month);
    if (open !== null && open !== "") target.searchParams.set("open", open);
    return redirect(target.pathname + target.search);
  }
  const me = await readScreenMe("money");
  if (me === null) return { screen: "refused" };
  const role = moneyRole(me.employee.role);
  if (role === null) return { screen: "refused" };
  const [boardResponse, partnerResponse, people] = await Promise.all([
    loadOk("/api/money/board"),
    loadOk("/api/catalog/partners"),
    loadEmployees(),
  ]);
  const board = await readJson<MoneyBoardBody>(boardResponse);
  return {
    screen: "open",
    role,
    board,
    transfers: board.transfers,
    parties: toPartyOptions((await readJson<{ partners: PartyWire[] }>(partnerResponse)).partners),
    people: people.map((person) => ({ id: person.id, name: person.name })),
  };
}

export async function moneyAction({ request }: ActionFunctionArgs): Promise<Response | MoneyActionData> {
  const form = await request.formData();
  const command = parseCommand(form.get("command"));
  if (command === null) return { error: "invalid_voucher_amount" };
  if (command.kind === "toggle-invoiced") {
    const response = await apiFetch(`/api/sales/orders/${command.orderId}/invoiced`, {
      method: "POST",
      json: { invoiced: command.invoiced },
    });
    if (response.status === 401) return redirect("/sign-in");
    if (response.status === 409) return redirect("/change-password");
    if (!response.ok) return { error: "invalid_order_state" };
    return { ok: true };
  }
  const result = await submitCommand(command);
  if (result.status === "unauthorized") return redirect("/sign-in");
  if (result.status === "password") return redirect("/change-password");
  if (result.status === "denied") return { error: result.code };
  return redirect(href(routeAfter(decodeLens(new URL(request.url).searchParams), command, result.ack)));
}

export async function blowingLoader(): Promise<MoneyDesk> {
  const me = await readScreenMe("blowing");
  if (me === null) return { screen: "refused" };
  const role = moneyRole(me.employee.role);
  if (role === null) return { screen: "refused" };
  const [boardResponse, partnerResponse, people] = await Promise.all([
    loadOk("/api/money/board"),
    loadOk("/api/catalog/partners"),
    loadEmployees(),
  ]);
  const board = await readJson<MoneyBoardBody>(boardResponse);
  return {
    screen: "open",
    role,
    board,
    transfers: board.transfers,
    parties: toPartyOptions((await readJson<{ partners: PartyWire[] }>(partnerResponse)).partners),
    people: people.map((person) => ({ id: person.id, name: person.name })),
  };
}

export async function blowingAction({ request }: ActionFunctionArgs): Promise<Response | MoneyActionData> {
  const form = await request.formData();
  const command = parseCommand(form.get("command"));
  if (command === null) return { error: "invalid_voucher_amount" };
  if (command.kind === "toggle-invoiced") return { error: "invalid_voucher_amount" };
  const result = await submitCommand(command);
  if (result.status === "unauthorized") return redirect("/sign-in");
  if (result.status === "password") return redirect("/change-password");
  if (result.status === "denied") return { error: result.code };
  const url = new URL(request.url);
  const target = new URL("/blowing", request.url);
  const month = url.searchParams.get("month");
  if (month !== null && month !== "") target.searchParams.set("month", month);
  if (result.ack.document === "voucher") {
    target.searchParams.set("open", result.ack.id);
  }
  return redirect(target.pathname + target.search);
}

