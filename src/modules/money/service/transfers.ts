import type { Env } from "../../platform/public.ts";
import {
  cancelTransferRecord,
  createTransferRecord,
  listTransferRecords,
  MoneyError,
  parseAccount,
  parseAccountingUnit,
  parseTransferInput,
  readTransferRecord,
  type CashTransferRow,
  type TransferState,
  type TransferView,
} from "../../cash/public.ts";
import { assertBlowingMonthOpen } from "./blowing-close.ts";
import {
  forbidden,
  json,
  permissionLevel,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";
import { moneyFail } from "./vouchers.ts";

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function toView(row: CashTransferRow): TransferView {
  return {
    id: row.id,
    code: row.code,
    fromAccount: parseAccount(row.fromAccount),
    toAccount: parseAccount(row.toAccount),
    unit: parseAccountingUnit(row.unit),
    amount: row.amount,
    note: row.note,
    state: row.state as TransferState,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createTransfer(
  env: Env,
  request: Request,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_cash_transfer") === "deny") return forbidden();

  try {
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") {
      throw new MoneyError("invalid_counter_account", "a transfer names both accounts");
    }
    const input = parseTransferInput(raw);
    await assertBlowingMonthOpen(env, input.unit, now);
    const stored = await createTransferRecord(
      env,
      session.actor,
      {
        fromAccount: input.fromAccount,
        toAccount: input.toAccount,
        unit: input.unit,
        amount: input.amount,
        note: textOrNull(raw.note),
        createdBy: session.employeeId,
      },
      now,
    );
    return json({ transfer: toView(stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function listTransferRows(env: Env): Promise<TransferView[]> {
  const rows = await listTransferRecords(env);
  return rows.map(toView);
}

export async function listTransfers(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_cash_transfer") === "deny") return forbidden();
  return json({ transfers: await listTransferRows(env) }, 200);
}

export async function cancelTransfer(
  env: Env,
  request: Request,
  transferId: string,
  now: Date = new Date(),
): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_cash_transfer") === "deny") return forbidden();

  try {
    const current = await readTransferRecord(env, transferId);
    if (!current) throw new MoneyError("voucher_not_found", `${transferId} is not a transfer`);
    if (current.state === "cancel") {
      throw new MoneyError("invalid_voucher_state", "transfer is already cancelled");
    }
    await assertBlowingMonthOpen(env, parseAccountingUnit(current.unit), current.createdAt);
    const raw = (await readJson(request)) as Record<string, unknown> | null;
    const reason = raw !== null && typeof raw === "object" ? textOrNull(raw.reason) : null;
    if (reason === null) {
      throw new MoneyError("missing_reason", "cancelling a posted transfer requires a reason");
    }
    const updated = await cancelTransferRecord(
      env,
      session.actor,
      current.id,
      current.state,
      reason,
      now,
    );
    return json({ transfer: toView(updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}
