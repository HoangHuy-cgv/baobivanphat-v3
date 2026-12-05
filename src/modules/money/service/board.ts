import { accountBoard, hoChiMinhMonth } from "../../cash/public.ts";
import type { Env } from "../../platform/public.ts";
import { blowingBoard } from "./blowing.ts";
import { isMonth } from "./blowing-close.ts";
import { listOpeningBalanceRows } from "./opening-balances.ts";
import { blowingPayablesByPartner, payablesByPartner } from "./payables.ts";
import { blowingInternalDebtsBySeller, blowingReceivablesByPartner, receivablesByPartner } from "./receivables.ts";
import { forbidden, json, permissionLevel, sessionFor, unauthorized } from "./session.ts";
import { listTransferRows } from "./transfers.ts";
import { listCashVouchers } from "./vouchers.ts";

export async function moneyBoard(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") !== "allow") return forbidden();
  const monthParam = new URL(request.url).searchParams.get("month");
  const month = monthParam !== null && isMonth(monthParam) ? monthParam : hoChiMinhMonth(new Date());
  const [receivables, payables, blowingReceivables, blowingPayables, blowingInternalDebts, vouchers, transfers, blowing, openings] = await Promise.all([
    receivablesByPartner(env),
    payablesByPartner(env),
    blowingReceivablesByPartner(env),
    blowingPayablesByPartner(env),
    blowingInternalDebtsBySeller(env, month),
    listCashVouchers(env),
    listTransferRows(env),
    blowingBoard(env),
    listOpeningBalanceRows(env),
  ]);
  const accounts = accountBoard(vouchers, transfers, openings);
  return json({ receivables, payables, blowingReceivables, blowingPayables, blowingInternalDebts, accounts, vouchers, transfers, blowing }, 200);
}
