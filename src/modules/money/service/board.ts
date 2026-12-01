import { accountBoard } from "../../cash/public.ts";
import type { Env } from "../../platform/public.ts";
import { blowingBoard } from "./blowing.ts";
import { blowingPayablesByPartner, payablesByPartner } from "./payables.ts";
import { blowingReceivablesByPartner, receivablesByPartner } from "./receivables.ts";
import { forbidden, json, permissionLevel, sessionFor, unauthorized } from "./session.ts";
import { listTransferRows } from "./transfers.ts";
import { listCashVouchers } from "./vouchers.ts";

export async function moneyBoard(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") === "deny") return forbidden();
  const [receivables, payables, blowingReceivables, blowingPayables, vouchers, transfers, blowing] = await Promise.all([
    receivablesByPartner(env),
    payablesByPartner(env),
    blowingReceivablesByPartner(env),
    blowingPayablesByPartner(env),
    listCashVouchers(env),
    listTransferRows(env),
    blowingBoard(env),
  ]);
  const accounts = accountBoard(vouchers, transfers);
  return json({ receivables, payables, blowingReceivables, blowingPayables, accounts, vouchers, transfers, blowing }, 200);
}
