import type { Env } from "../../platform/public.ts";
import { blowingBoard } from "./blowing.ts";
import { receivablesByPartner } from "./receivables.ts";
import { forbidden, json, permissionLevel, sessionFor, unauthorized } from "./session.ts";
import { listTransferRows } from "./transfers.ts";
import { listCashVouchers } from "./vouchers.ts";

/** Everything the four Tài chính tabs read, in one round trip. */
export async function moneyBoard(env: Env, request: Request): Promise<Response> {
  const session = await sessionFor(env, request);
  if (!session) return unauthorized();
  if (permissionLevel(session, "record_payment_voucher") === "deny") return forbidden();
  const [receivables, vouchers, transfers, blowing] = await Promise.all([
    receivablesByPartner(env),
    listCashVouchers(env),
    listTransferRows(env),
    blowingBoard(env),
  ]);
  return json({ receivables, vouchers, transfers, blowing }, 200);
}
