import { accountBoard } from "../../cash/public.ts";
import type { Env } from "../../platform/public.ts";
import { blowingBoard } from "./blowing.ts";
import { payablesByPartner } from "./payables.ts";
import { receivablesByPartner } from "./receivables.ts";
import { forbidden, json, permissionLevel, sessionFor, unauthorized } from "./session.ts";
import { listTransferRows } from "./transfers.ts";
import { listCashVouchers } from "./vouchers.ts";

export async function moneyBoard(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") === "deny") return forbidden();
  const [receivables, payables, vouchers, transfers, blowing] = await Promise.all([
    receivablesByPartner(env),
    payablesByPartner(env),
    listCashVouchers(env),
    listTransferRows(env),
    blowingBoard(env),
  ]);
  const accounts = accountBoard(vouchers, transfers);
  return json({ receivables, payables, accounts, vouchers, transfers, blowing }, 200);
}
