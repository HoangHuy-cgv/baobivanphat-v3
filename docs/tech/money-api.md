# Tài chính API contract (`/api/money`)

The `/money` UI slice codes against this contract instead of inferring behavior from the current screen. Business rules live in [money.md](../business/money.md); layout lives in [ui-contract.md](../designs/ui-contract.md) and [docs/features/money.md](../features/money.md). The domain types live in `src/modules/cash/model/voucher.ts`, `src/modules/cash/model/board.ts`, `src/modules/cash/model/transfer.ts`, and `src/modules/money/model/refund.ts`.

## 1. Envelope and errors

Every handler answers JSON. A refusal is `{ "error": "<code>" }`; the code is one of `MoneyErrorCode` (plus `no_permission` and `unauthorized` from the shared guards). HTTP status:

| Status | Codes |
| :--- | :--- |
| `401` | `unauthorized` |
| `403` | `no_permission`, `no_permission_refund` |
| `404` | `voucher_not_found`, `order_not_found`, `month_not_closed` (close read only) |
| `400` | every other code in [glossary §25](../business/glossary.md) |

The UI never renders a raw code. `src/modules/money/views/labels.ts` owns the Vietnamese label for every code, with a generic Vietnamese fallback for an unknown code. A unit test iterates the exported code list, so adding a code without a label fails the gate.

## 2. Category registry

`category` is the closed registry in [money.md §1.4](../business/money.md), and that section owns the table, the ERPNext `Payment Entry` mapping, and the party and allocation rules. This file keeps the wire shapes.

`POST /api/money/vouchers` takes any `receive` code in `category` and defaults to `customer_receipt` when the field is absent. `POST /api/money/payments` takes any `pay` code except `customer_refund`. Both take `partnerId` and `employeeId` only where the party column of that table allows them, and refuse the other with `invalid_partner` or `invalid_employee`. An unknown code, or a code of the other kind, refuses with `invalid_category`. `supplier_refund` refuses a missing partner, or a partner that is not a supplier, with `invalid_partner`.

The reference account of each category is read from `categoryAccountCode(kind, category)` in `src/modules/cash/model/voucher.ts`. It is a display note; no endpoint stores it, filters by it, or sums by it.

`customer_refund` is reached only through `POST /api/money/refunds`; it is not offered by the ordinary payment form. A refund target is either an overpaid `sale` order (credit `= refundDue - posted refunds`) or a posted `customer_receipt` receipt (credit `= amount - allocations - posted refunds`, never below zero).

## 3. Endpoints

| Method | Path | Permission | Request / response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/money/board` | `record_payment_voucher` | `MoneyBoard & { transfers: TransferView[] }`; see `MoneyBoard` below |
| `GET` | `/api/money/vouchers/:id` | `record_payment_voucher` | `{ voucher: VoucherDetail }` |
| `PATCH` | `/api/money/vouchers/:id` | `record_money_in_voucher` at `allow` level for a receipt, `record_payment_voucher` for a payment | `{ voucher: VoucherDetail }`; draft only |
| `POST` | `/api/money/vouchers` | `record_money_in_voucher` / `record_scrap_sale` | `{ voucher: VoucherDetail }`, `201` |
| `POST` | `/api/money/payments` | `record_supplier_payment` / `record_payment_voucher` | `{ voucher: VoucherDetail }`, `201` |
| `POST` | `/api/money/refunds` | `create_cash_refund` | `{ voucher: VoucherDetail }`, `201` |
| `POST` | `/api/money/blowing/close` | `record_payment_voucher` | `{ month, revenue, cost }` → `{ close }`, `201` |
| `GET` | `/api/money/blowing/close?month=` | `record_payment_voucher` | `{ close }`, or `404` `month_not_closed` |
| `POST` | `/api/money/blowing/payouts` | `record_payment_voucher` | `{ month, owner, amount, account, partnerId? }` → `{ voucher: VoucherDetail }`, `201` |
| `POST` | `/api/money/vouchers/:id/approve` | `submit_money_in_voucher`; `approve_cash_refund` for `customer_refund` | `{ voucher: VoucherDetail }` |
| `POST` | `/api/money/vouchers/:id/cancel` | `cancel_draft_voucher` for draft, `submit_money_in_voucher` for posted | `{ voucher: VoucherDetail }` |
| `POST` | `/api/money/vouchers/:id/allocate` | `unlink_voucher_allocation` | `{ orderId, allocatedAmount }` on a posted `customer_receipt`, or `{ referenceType: "purchase_order" \| "print_job", referenceId, allocatedAmount }` on a posted `supplier_payment` → `{ voucher: VoucherDetail }` |
| `POST` | `/api/money/voucher-lines/:lineId/unlink` | `unlink_voucher_allocation` | `{ voucher: VoucherDetail }` |
| `GET` | `/api/money/ledger?kind=&state=&q=&span=&page=&limit=` | `record_payment_voucher` | `Page<VoucherRow>`; kind required (`receive` or `pay`), state `all|draft|unapproved|posted|cancel`, span `today|week|month|all` |
| `GET` | `/api/money/refund-targets?partnerId=` | `create_cash_refund` | `{ targets: RefundTarget[] }` |
| `GET` | `/api/money/unallocated` | `unlink_voucher_allocation` | `{ vouchers: UnallocatedReceipt[] }` |
| `GET` | `/api/money/transfers` | `record_cash_transfer` | `{ transfers: TransferView[] }` |
| `POST` | `/api/money/transfers` | `record_cash_transfer` | `{ transfer: TransferView }`, `201` |
| `POST` | `/api/money/transfers/:id/cancel` | `record_cash_transfer` | `{ transfer: TransferView }` |

The ledger query filters by time before paginating, so `total`, `pages`, and the page itself all describe the same filtered set. `span` defaults to `all`; `today` starts at the ICT (UTC+7) midnight of the request day, `week` is a rolling 7×24h window, `month` starts at the ICT month start, and `all` applies no bound. A value outside those four refuses with `invalid_span`.

## 4. Shapes

### `MoneyBoard` (`GET /api/money/board`)

```ts
{
  receivables: { total: number; partners: ReceivablePartner[] };
  payables: { total: number; partners: PayablePartner[] };
  accounts: { total: number; items: AccountBalance[] };
  vouchers: VoucherRow[];
  transfers: TransferView[];
  blowing: { fund: number; months: BlowingMonth[]; rows: BlowingLine[] };
}

ReceivablePartner = {
  partnerId: string; code: string; name: string;
  role: "customer" | "supplier" | "both";
  paymentMode: "prepaid" | "postpaid" | "credit";
  totalBilled: number; totalPaid: number; receivable: number;
  orders: ReceivableOrder[];
}

ReceivableOrder = {
  id: string; code: string; createdAt: string; state: string;
  summary: string; invoiced: boolean; delivered: boolean;
  amountToCollect: number; paid: number; receivable: number;
}

PayablePartner = {
  partnerId: string; code: string; name: string;
  supplierKind: "material" | "silk";
  paymentMode: "prepaid" | "postpaid" | "credit";
  totalBilled: number; totalPaid: number; payable: number;
  documents: PayableDocument[];
}

PayableDocument = {
  id: string; referenceType: "purchase_order" | "print_job"; createdAt: string;
  summary: string; received: boolean; invoiced: boolean;
  amount: number; paid: number; payable: number;
}

AccountBalance = {
  account: "sacom" | "acb" | "vietcom" | "cash";
  inTotal: number; outTotal: number; balance: number;
}
```

* `ReceivablePartner.paymentMode` is the partner's current customer mode (`customer_payment_mode`); a partner missing from the catalog falls back to the order's own mode.
* `ReceivableOrder.invoiced` is `sales_order.invoiced`; `POST /api/sales/orders/:id/invoiced` toggles it. `delivered` is the computed `full` flag of [glossary §2.2](../business/glossary.md): delivered quantity reached the settled quantity. A partly delivered order is `false`.
* `ReceivableOrder.summary` is the same text the `Đơn hàng` list prints for the order: the brand when the order carries one, otherwise the first line's product name, with `(+N)` when more lines follow. The code `DH-...` stays in `code` for the subtable exception of [money.md §1.4](../business/money.md).
* `payables` lists every `PO` and `IN` that is not `cancel` and whose `payable` is not `0`, grouped by supplier; [money.md §5](../business/money.md) owns the amounts. `paid` sums posted `supplier_payment` allocations. `paymentMode` is the supplier mode (`supplier_payment_mode`), `received` says the `PO` reached `received` or the `IN` reached `closed`, `invoiced` says the supplier invoice is in hand, and `summary` is the first line name with `(+N)` when more lines follow. [purchase-api.md](purchase-api.md) owns the document shapes.
* `accounts.items` lists the four accounts in `ACCOUNTS` order. [money.md §1.5](../business/money.md) owns the rule; `accountBoard` in `src/modules/cash/model/board.ts` is the only place that computes it.
* `transfers` lists every transfer, posted or cancelled, newest first.

### `VoucherDetail`

```ts
{
  id: string; code: string; kind: "receive" | "pay";
  category: VoucherCategory; state: "draft" | "posted" | "cancel";
  partnerId: string | null; partnerCode: string | null; partnerName: string | null;
  partnerLegalName: string | null;
  employeeId: string | null; employeeName: string | null;
  account: "cash" | "sacom" | "acb" | "vietcom";
  unit: "van_phat" | "blowing_machine";
  amount: number; allocatedAmount: number; unallocatedAmount: number;
  note: string | null; createdBy: string; createdByName: string | null;
  postedBy: string | null; postedByName: string | null;
  postedAt: string | null; createdAt: string;
  lines: {
    id: string;
    referenceType: "sales_order" | "purchase_order" | "receipt" | "print_job" | "cash_voucher";
    referenceId: string;
    referenceCode: string | null; // DH-..., PT-..., PN-..., TR-...
    allocatedAmount: number;
  }[];
  history: {
    actorId: string; actorName: string | null;
    field: string; before: string | null; after: string | null;
    reason: string | null; at: number; // epoch seconds
  }[];
}
```

`referenceCode` is the display label; the stored link is the UUID. A missing target yields `null`, never a fabricated code.

`employeeName`, `createdByName`, and `postedByName` resolve `cash_voucher.employee_id`, `created_by`, and `posted_by` against `employee.id`, the key those three columns store; a voucher whose employee row is gone carries `null`.

`partnerLegalName` is the name a printed voucher shows: `partner.full_name` when it holds one, otherwise `partner.name`; `null` when the voucher carries no partner. `history` is the `change_log` trail of this voucher, newest first and capped at 50 entries. Each entry names the field that changed, the before and after text, the reason when one was required, and the actor and epoch second recorded with it.

### `VoucherRow` (board and ledger)

The summary row used by the ledger table and the KPIs: `id`, `code`, `kind`, `category`, `partnerId`, `partnerName`, `employeeId`, `employeeName`, `account`, `unit`, `amount`, `allocatedAmount`, `unallocatedAmount`, `state`, `note`, `createdAt`, `createdBy`. The detail drawer reads `VoucherDetail`, not this row.

### `RefundTarget`

```ts
{ kind: "order" | "receipt"; id: string; code: string; credit: number; createdAt: string }
```

`kind: "order"` lists a `sale` order with `refundDue > 0`; `kind: "receipt"` lists a posted `customer_receipt` with unallocated money. The picker labels each target with `DH-...` or `PT-...`.

### `Page<T>`

```ts
{ rows: T[]; total: number; page: number; limit: number; pages: number }
```

`page` starts at `1`, `limit` defaults to `20` and is capped at `100`, and `pages` is `Math.max(1, Math.ceil(total / limit))`. A non-integer or out-of-range value refuses with `invalid_page`. Ordering is `createdAt` descending, with `id` as the stable tie-breaker.

## 5. Draft edit rules

`PATCH /api/money/vouchers/:id` changes `amount`, `account`, `unit`, `note`, and, for a `customer_receipt` or a `supplier_payment`, replaces `allocations` when supplied. `category`, `partnerId`, and `employeeId` are immutable on edit; a wrong partner means cancel and recreate. A `customer_refund` draft keeps its single refund target; changing `amount` updates that line and must stay at or below the target credit. Every changed field writes one `change_log` row. A posted or cancelled voucher refuses with `voucher_not_editable`.

A voucher whose `settlementMonth` is set is the month-end `Chia 50/50` settlement document of a `blowing_machine` month ([money.md §6](../business/money.md)); it is a permanent record, so it refuses the edit with `settled_month_locked` even while it is still a draft. Posting, cancelling, and unlinking an allocation line already refuse for the same reason.

The close and the payout are implemented: [blowing-settlement.md](blowing-settlement.md) owns both. `POST /api/money/blowing/close` stores one `blowing_month_close` row, creates no voucher, and locks the month against creating, posting, editing, cancelling, or unlinking a `blowing_machine` document dated in it. `POST /api/money/blowing/payouts` writes one `other` voucher tagged `settlement_month` for one owner, capped by that owner's remaining share, and never touches the closed result.

## 6. Page measurement and reset

The `Phải thu` partner expansion is a nested table. The fitted pagination measures only the outer table's first `tbody`; a top-level row containing a nested table is reserved height, not a content row. `ResizeObserver` watches the outer table, so expand/collapse re-fits without counting child rows. Page state resets to `1` when the tab, state filter, search, query, time range, or `Máy thổi` month changes; the implementation uses a `key` on the table component (or a reset key in `useTablePage`) because `useEffect` state sync is banned. Without both, one expanded partner can shrink the page to one row and a filter change can leave the paginator on an empty page.
