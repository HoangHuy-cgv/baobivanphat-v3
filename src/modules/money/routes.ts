import { passwordGuard } from "../access/public.ts";
import type { ApiGateEntry, ApiRoute } from "../platform/public.ts";
import { routeParam } from "../platform/public.ts";
import { moneyBoard } from "./service/board.ts";
import { closeBlowingMonth, readBlowingClose } from "./service/blowing-close.ts";
import { createBlowingPayout } from "./service/blowing-payout.ts";
import { createCashRefund, listRefundTargetsRoute } from "./service/refunds.ts";
import { cancelTransfer, createTransfer, listTransfers } from "./service/transfers.ts";
import {
  allocateVoucherToOrder,
  approveVoucher,
  cancelVoucher,
  createCashPaymentVoucher,
  createCashReceiptVoucher,
  getVoucher,
  listUnallocatedReceiptsRoute,
  listVouchersRoute,
  unlinkVoucherLine,
  updateDraftVoucher,
} from "./service/vouchers.ts";

export const gates: ApiGateEntry[] = [{ path: "/api/money/*", handler: passwordGuard }];

export const routes: ApiRoute[] = [
  { method: "GET", path: "/api/money/board", handler: (c) => moneyBoard(c.env, c.req.raw) },

  {
    method: "GET",
    path: "/api/money/unallocated",
    handler: (c) => listUnallocatedReceiptsRoute(c.env, c.req.raw),
  },
  {
    method: "GET",
    path: "/api/money/ledger",
    handler: (c) => listVouchersRoute(c.env, c.req.raw),
  },
  {
    method: "GET",
    path: "/api/money/refund-targets",
    handler: (c) => listRefundTargetsRoute(c.env, c.req.raw),
  },
  {
    method: "GET",
    path: "/api/money/vouchers/:id",
    handler: (c) => getVoucher(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "PATCH",
    path: "/api/money/vouchers/:id",
    handler: (c) => updateDraftVoucher(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/money/vouchers",
    handler: (c) => createCashReceiptVoucher(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/money/payments",
    handler: (c) => createCashPaymentVoucher(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/money/refunds",
    handler: (c) => createCashRefund(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/money/vouchers/:id/approve",
    handler: (c) => approveVoucher(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/money/vouchers/:id/cancel",
    handler: (c) => cancelVoucher(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/money/vouchers/:id/allocate",
    handler: (c) => allocateVoucherToOrder(c.env, c.req.raw, routeParam(c, "id")),
  },
  {
    method: "POST",
    path: "/api/money/voucher-lines/:lineId/unlink",
    handler: (c) => unlinkVoucherLine(c.env, c.req.raw, routeParam(c, "lineId")),
  },

  { method: "GET", path: "/api/money/transfers", handler: (c) => listTransfers(c.env, c.req.raw) },
  {
    method: "POST",
    path: "/api/money/blowing/close",
    handler: (c) => closeBlowingMonth(c.env, c.req.raw),
  },
  {
    method: "GET",
    path: "/api/money/blowing/close",
    handler: (c) => readBlowingClose(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/money/blowing/payouts",
    handler: (c) => createBlowingPayout(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/money/transfers",
    handler: (c) => createTransfer(c.env, c.req.raw),
  },
  {
    method: "POST",
    path: "/api/money/transfers/:id/cancel",
    handler: (c) => cancelTransfer(c.env, c.req.raw, routeParam(c, "id")),
  },
];
