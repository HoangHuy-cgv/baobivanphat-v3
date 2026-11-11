import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";

import { allocateCode, recordChange, type Env } from "../../platform/public.ts";
import {
  MoneyError,
  parseAccountingUnit,
  parseAccount,
} from "../model/voucher.ts";
import { parseTransferInput, type TransferState, type TransferView } from "../model/transfer.ts";
import { cashTransfer } from "../schema.ts";
import {
  forbidden,
  json,
  permissionLevel,
  readJson,
  sessionFor,
  unauthorized,
} from "./session.ts";
import { assertBlowingMonthOpen } from "./blowing-close.ts";
import { moneyFail } from "./vouchers.ts";

function dbFor(env: Env) {
  return drizzle(env.DB, { schema: { cashTransfer } });
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function toView(row: typeof cashTransfer.$inferSelect): TransferView {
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
    const id = crypto.randomUUID();
    const allocated = await allocateCode(env, {
      request: { kind: "document", prefix: "TR" },
      requestId: `cash-transfer:${id}`,
    });
    const db = dbFor(env);
    await db.insert(cashTransfer).values({
      id,
      code: allocated.code,
      fromAccount: input.fromAccount,
      toAccount: input.toAccount,
      unit: input.unit,
      amount: input.amount,
      note: textOrNull(raw.note),
      state: "posted",
      createdBy: session.employeeId,
      createdAt: now,
      updatedAt: now,
    });
    await recordChange(env, session.actor, {
      entity: "cash_transfer",
      entityId: id,
      field: "state",
      before: null,
      after: "posted",
    });
    const stored = await db.select().from(cashTransfer).where(eq(cashTransfer.id, id)).get();
    if (!stored) throw new MoneyError("voucher_not_found", id);
    return json({ transfer: toView(stored) }, 201);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}

export async function listTransferRows(env: Env): Promise<TransferView[]> {
  const rows = await dbFor(env)
    .select()
    .from(cashTransfer)
    .orderBy(desc(cashTransfer.createdAt))
    .all();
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
    const db = dbFor(env);
    const current = await db.select().from(cashTransfer).where(eq(cashTransfer.id, transferId)).get();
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
    await db
      .update(cashTransfer)
      .set({ state: "cancel", updatedAt: now })
      .where(eq(cashTransfer.id, current.id));
    await recordChange(env, session.actor, {
      entity: "cash_transfer",
      entityId: current.id,
      field: "state",
      before: current.state,
      after: "cancel",
      reason,
    });
    const updated = await db
      .select()
      .from(cashTransfer)
      .where(eq(cashTransfer.id, current.id))
      .get();
    if (!updated) throw new MoneyError("voucher_not_found", transferId);
    return json({ transfer: toView(updated) }, 200);
  } catch (error) {
    if (error instanceof MoneyError) return moneyFail(error);
    throw error;
  }
}
