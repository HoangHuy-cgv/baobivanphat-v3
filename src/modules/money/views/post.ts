import { redirect, type ActionFunctionArgs, type LoaderFunctionArgs } from "react-router";

import { loadEmployees, readScreenMe } from "../../access/public.ts";
import { apiFetch, DecodeError, count, flag, listOf, nullable, obj, oneOf, readJson, text, tryReadJson } from "../../platform/public.ts";
import {
  ACCOUNTING_UNITS,
  ACCOUNTS,
  PAY_CATEGORIES,
  VOUCHER_KINDS,
  VOUCHER_STATES,
  type MoneyRole,
} from "../../cash/public.ts";
import { decodeBoard, decodePartyList, type MoneyDesk } from "./decode.ts";
import { decodeLens, href } from "./lens.ts";
import {
  RECEIVE_CHOICE_ORDER,
  routeAfter,
  type CommandAck,
  type MoneyActionData,
  type MoneyCommand,
} from "./commands.ts";

const COMMAND_KINDS = [
  "create-receipt",
  "create-payment",
  "create-refund",
  "create-transfer",
  "post",
  "cancel",
  "allocate",
  "toggle-invoiced",
] as const;

const decodeToggleInvoiced = obj<Extract<MoneyCommand, { kind: "toggle-invoiced" }>>({
  kind: oneOf(["toggle-invoiced"] as const),
  orderId: text,
  invoiced: flag,
});

const decodeCreateReceipt = obj<Extract<MoneyCommand, { kind: "create-receipt" }>>({
  kind: oneOf(["create-receipt"] as const),
  category: oneOf(RECEIVE_CHOICE_ORDER),
  partnerId: nullable(text),
  employeeId: nullable(text),
  account: oneOf(ACCOUNTS),
  unit: oneOf(ACCOUNTING_UNITS),
  amount: count,
  note: nullable(text),
  allocations: listOf(obj({ orderId: text, allocatedAmount: count })),
});

const decodeCreatePayment = obj<Extract<MoneyCommand, { kind: "create-payment" }>>({
  kind: oneOf(["create-payment"] as const),
  category: oneOf(PAY_CATEGORIES),
  account: oneOf(ACCOUNTS),
  unit: oneOf(ACCOUNTING_UNITS),
  amount: count,
  note: nullable(text),
  partnerId: nullable(text),
  employeeId: nullable(text),
});

const decodeCreateRefund = obj<Extract<MoneyCommand, { kind: "create-refund" }>>({
  kind: oneOf(["create-refund"] as const),
  partnerId: text,
  voucherId: text,
  account: oneOf(ACCOUNTS),
  unit: oneOf(ACCOUNTING_UNITS),
  amount: count,
  note: nullable(text),
});

const decodeCreateTransfer = obj<Extract<MoneyCommand, { kind: "create-transfer" }>>({
  kind: oneOf(["create-transfer"] as const),
  fromAccount: oneOf(ACCOUNTS),
  toAccount: oneOf(ACCOUNTS),
  unit: oneOf(ACCOUNTING_UNITS),
  amount: count,
  note: nullable(text),
});

const decodePost = obj<Extract<MoneyCommand, { kind: "post" }>>({
  kind: oneOf(["post"] as const),
  voucherId: text,
});

const decodeCancel = obj<Extract<MoneyCommand, { kind: "cancel" }>>({
  kind: oneOf(["cancel"] as const),
  voucherId: text,
  reason: nullable(text),
});

const decodeAllocate = obj<Extract<MoneyCommand, { kind: "allocate" }>>({
  kind: oneOf(["allocate"] as const),
  voucherId: text,
  orderId: text,
  allocatedAmount: count,
});

const decodeVoucherEnvelope = obj({
  voucher: obj({
    id: text,
    code: text,
    kind: oneOf(VOUCHER_KINDS),
    state: oneOf(VOUCHER_STATES),
  }),
});

const decodeRefundEnvelope = obj({
  voucher: obj({
    id: text,
    code: text,
    kind: oneOf(VOUCHER_KINDS),
    state: oneOf(VOUCHER_STATES),
  }),
});

const decodeTransferEnvelope = obj({ transfer: obj({ code: text }) });

const decodeErrorBody = obj({ error: text });

export function parseCommand(value: unknown): MoneyCommand {
  const kind = oneOf(COMMAND_KINDS)(
    typeof value === "object" && value !== null && "kind" in value ? value.kind : undefined,
  );
  switch (kind) {
    case "create-receipt":
      return decodeCreateReceipt(value);
    case "create-payment":
      return decodeCreatePayment(value);
    case "create-refund":
      return decodeCreateRefund(value);
    case "create-transfer":
      return decodeCreateTransfer(value);
    case "post":
      return decodePost(value);
    case "cancel":
      return decodeCancel(value);
    case "allocate":
      return decodeAllocate(value);
    case "toggle-invoiced":
      return decodeToggleInvoiced(value);
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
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

export async function submitCommand(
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
    try {
      const payload = await tryReadJson(response, decodeErrorBody);
      return { status: "denied", code: payload?.error ?? "invalid_voucher_state" };
    } catch (error) {
      if (error instanceof DecodeError) return { status: "denied", code: "invalid_voucher_state" };
      throw error;
    }
  }
  if (command.kind === "create-refund") {
    const body = await readJson(response, decodeRefundEnvelope);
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
    const body = await readJson(response, decodeTransferEnvelope);
    return { status: "ack", ack: { document: "transfer", code: body.transfer.code } };
  }
  const body = await readJson(response, decodeVoucherEnvelope);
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
  const board = await readJson(boardResponse, decodeBoard);
  return {
    screen: "open",
    role,
    board,
    transfers: board.transfers,
    parties: await readJson(partnerResponse, decodePartyList),
    people: people.map((person) => ({ id: person.id, name: person.name })),
  };
}

export async function moneyAction({ request }: ActionFunctionArgs): Promise<Response | MoneyActionData> {
  const form = await request.formData();
  const raw = form.get("command");
  let command: MoneyCommand;
  try {
    command = parseCommand(JSON.parse(typeof raw === "string" ? raw : ""));
  } catch (error) {
    if (error instanceof DecodeError || error instanceof SyntaxError) return { error: "invalid_voucher_amount" };
    throw error;
  }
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
  const board = await readJson(boardResponse, decodeBoard);
  return {
    screen: "open",
    role,
    board,
    transfers: board.transfers,
    parties: await readJson(partnerResponse, decodePartyList),
    people: people.map((person) => ({ id: person.id, name: person.name })),
  };
}

export async function blowingAction({ request }: ActionFunctionArgs): Promise<Response | MoneyActionData> {
  const form = await request.formData();
  const raw = form.get("command");
  let command: MoneyCommand;
  try {
    command = parseCommand(JSON.parse(typeof raw === "string" ? raw : ""));
  } catch (error) {
    if (error instanceof DecodeError || error instanceof SyntaxError) return { error: "invalid_voucher_amount" };
    throw error;
  }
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

