# Statecharts and TLA+ models

This document is the user-facing statechart and the formal model map for the three core business
lifecycles of Bao Bi Van Phat v3: quotation to sales order, sales order with supply and fulfillment,
and cash voucher allocation. The executable models live in `docs/tech/tla/`. Each model is checked by
TLC with safety invariants and a temporal liveness property.

The `tla` job in `.github/workflows/check.yml` runs all three models on every pull request, and the
merge job needs it.

The spec-to-code drift test is `tests/unit/tla-statechart-invariants.test.ts`. The gate row is in
[gates.md](gates.md).

## State constants

The TypeScript constants are the source of truth. The models and diagrams use the same strings.

| Lifecycle | Constant | States |
| :--- | :--- | :--- |
| Quotation | `QUOTATION_STATES` | `pending_price`, `priced`, `converted`, `rejected`, `expired`, `cancel` |
| Sales order | `ORDER_STATES` | `draft`, `sale`, `cancel`; `completed` is derived from `full` and `receivable` |
| Purchase order | `PURCHASE_ORDER_STATES` | `ordered`, `partial_receipt`, `received`, `cancel` |
| Print job | `PRINT_JOB_STATES` | `job_draft`, `sent`, `partial`, `closed`, `cancel` |
| Cash voucher | `VOUCHER_STATES` | `draft`, `posted`, `cancel` |

## 1. Quotation to sales order

```mermaid
stateDiagram-v2
    [*] --> pending_price : createQuotation<br/>actor has create_or_edit_quotation
    pending_price --> pending_price : updateQuotation<br/>guard: state stays pending_price
    pending_price --> priced : priceQuotation<br/>guard: every line has unitPrice and MOQ<br/>guard: rotogravure and offset tool rules hold
    pending_price --> rejected : rejectQuotation<br/>guard: reason is present
    pending_price --> cancel : cancelQuotation
    priced --> rejected : rejectQuotation<br/>guard: reason is present
    priced --> expired : expiry sweep<br/>guard: now > expiresAt (15 days)
    priced --> cancel : cancelQuotation
    priced --> converted : convertQuotation<br/>guard: customer is active<br/>guard: every line has price and MOQ<br/>guard: requested quantity >= MOQ<br/>guard: bulk brand is present<br/>guard: quotation has no convertedOrderId
    converted --> [*]
    rejected --> [*]
    expired --> [*]
    cancel --> [*]
```

## 2. Sales order, purchase order, and print job

```mermaid
stateDiagram-v2
    [*] --> so_draft : createOrder or convertQuotation
    so_draft --> so_draft : updateOrder<br/>guard: no live child locks the line
    so_draft --> so_sale : confirmOrder<br/>guard: Gate 1 passes<br/>prepaid: deposit paid and print tool paid<br/>postpaid and credit: no deposit
    so_draft --> so_cancel : cancelDraft<br/>guard: orderPaid = 0<br/>action: unlink draft allocations
    so_sale --> so_sale : record production, delivery, or supply child
    so_sale --> so_completed : completion<br/>guard: every line is delivered<br/>guard: no live child remains<br/>guard: Gate 2 receivable is 0, or payment mode is credit
    so_sale --> so_cancel : cancelConfirmed<br/>guard: no live child
    so_completed --> [*]
    so_cancel --> [*]

    [*] --> po_ordered : createPurchaseOrder
    po_ordered --> po_partial_receipt : receiveGoods or postDraftReceipt<br/>guard: posted quantity covers part of the order
    po_partial_receipt --> po_partial_receipt : receiveGoods<br/>guard: some line is still short
    po_partial_receipt --> po_received : receiveGoods<br/>guard: every line is fully received
    po_partial_receipt --> po_received : closePurchaseOrder
    po_ordered --> po_cancel : cancelPurchaseOrder<br/>guard: no posted receipt and no supplier payment
    po_partial_receipt --> po_cancel : cancelPurchaseOrder<br/>guard: net received quantity is 0 and no supplier payment
    po_received --> [*]
    po_cancel --> [*]

    [*] --> pj_job_draft : createPrintJob without send
    pj_job_draft --> pj_sent : sendPrintJob
    pj_job_draft --> pj_cancel : cancelPrintJob<br/>guard: no return and no write-off
    pj_sent --> pj_partial : recordPrintReturns<br/>guard: some sent quantity is still open
    pj_sent --> pj_closed : recordPrintReturns<br/>guard: returned plus damaged covers sent
    pj_partial --> pj_partial : recordPrintReturns<br/>guard: some sent quantity is still open
    pj_partial --> pj_closed : recordPrintReturns<br/>guard: returned plus damaged covers sent
    pj_sent --> pj_cancel : cancelPrintJob<br/>guard: no return and no write-off
    pj_partial --> pj_cancel : cancelPrintJob<br/>guard: no return and no write-off
    pj_closed --> [*]
    pj_cancel --> [*]
```

## 3. Cash voucher and allocation

```mermaid
stateDiagram-v2
    [*] --> v_draft : createCashReceiptVoucher or createCashPaymentVoucher<br/>actor has no auto-post role
    [*] --> v_posted : create voucher as director or accountant<br/>customer_refund stays draft for accountant
    v_draft --> v_posted : approveVoucher<br/>guard: category allows posting<br/>guard: customer_refund needs approve_cash_refund<br/>guard: every target is still active
    v_draft --> v_cancel : cancelVoucher<br/>guard: draft cancel permission
    v_posted --> v_cancel : cancelVoucher<br/>guard: reason is present
    v_posted --> v_posted : allocateVoucherToOrder or supplier allocation<br/>guard: unallocated amount covers the line<br/>guard: target order, PO, or print job is not cancelled<br/>guard: allocated total <= document amount
    v_posted --> v_posted : unlinkVoucherLine<br/>guard: reason is present for a posted voucher
    v_posted --> v_posted : createCashRefund or approve refund<br/>guard: refund amount <= remaining credit
    v_posted --> [*]
    v_cancel --> [*]
```

## Spec to code traceability

| Model element | Kind | Code surface |
| :--- | :--- | :--- |
| `QUOTATION_STATES` | state constant | `src/modules/sales/model/quotation.ts` |
| `Price` | transition | `priceQuotation` in `src/modules/sales/service/quotations.ts` |
| `Convert` | transition | `convertQuotation` in `src/modules/sales/service/quotations.ts` |
| `Reject` and `Expire` | transition | `rejectQuotation`, `expireIfNeeded` in `src/modules/sales/service/quotations.ts` |
| `Cancel` | transition | `cancelQuotation` in `src/modules/sales/service/quotations.ts` |
| `QuotationNotConvertible` | invariant | `convertQuotation` state guard and line price guard |
| `UniqueConvertedOrder` | invariant | `convertedOrderId` guard and `sales_order_quotation_unique` |
| `ConvertedQuotationImmutable` | invariant | `priceQuotation` accepts only `pending_price` |
| `QuotationTermination` | liveness | `isQuotationExpired` and every terminal service path |
| `ORDER_STATES` | state constant | `src/modules/sales/model/order.ts` |
| `ConfirmOrder` and `Gate1PrepaidInvariant` | transition and invariant | `gate1Refusal` and `confirmGate` in `src/modules/sales/model/order.ts` |
| `CompletionGate2` | invariant | `gate2Refusal`, `isCompleted`, `canDeliver` in `src/modules/sales/model/order.ts` |
| `CancelDraftOrder` | transition | `cancelDraft` in `src/modules/sales/service/cancel.ts` |
| `CancelSaleOrder` | transition | `cancelConfirmed` in `src/modules/sales/service/cancel.ts` |
| `NoCancelWithLiveChildrenOrPostedMoney` | invariant | `cancelDraft`, `cancelConfirmed`, `cancelPurchaseOrderRecord`, `cancelPrintJobRecord` |
| `PURCHASE_ORDER_STATES` | state constant | `src/modules/supply/model/supply.ts` |
| `ReceiveMore` | transition | `receiveGoods` and `postDraftReceipt` in `src/modules/supply/service/purchase-orders.ts` |
| `CloseShortOnlyFromPartialReceipt` | invariant | `closePurchaseOrderRecord` in `src/modules/supply/service/purchase-orders.ts` |
| `PRINT_JOB_STATES` | state constant | `src/modules/supply/model/supply.ts` |
| `SendJob` and `RecordReturn` | transition | `sendPrintJobRecord` and `recordPrintReturns` in `src/modules/supply/service/print-jobs.ts` |
| `CancelPrintJob` | transition | `cancelPrintJobRecord` in `src/modules/supply/service/print-jobs.ts` |
| `OrderTermination`, `PurchaseTermination`, `PrintTermination` | liveness | the terminal states above |
| `VOUCHER_STATES` | state constant | `src/modules/cash/model/voucher.ts` |
| `Post` | transition | `approveVoucher` and `initialVoucherState` in `src/modules/money/service/vouchers.ts` |
| `CancelVoucher` | transition | `cancelVoucher` in `src/modules/money/service/vouchers.ts` |
| `AllocateReceipt` | transition | `allocateVoucherToOrder` in `src/modules/money/service/vouchers.ts` |
| `UnlinkReceipt` | transition | `unlinkVoucherLine` in `src/modules/money/service/vouchers.ts` |
| `RefundReceipt` | transition | `createCashRefund` in `src/modules/money/service/refunds.ts` |
| `AllocatePurchasePayment` | transition | `assertSupplierTargetsValid` in `src/modules/money/service/payables.ts` |
| `ReceiptConservation` | invariant | `computeUnallocatedAmount` and `assertAllocationsWithinAmount` in `src/modules/cash/model/voucher.ts` |
| `NoEffectiveAllocationToCancelled` | invariant | `assertSupplierTargetsValid` in `src/modules/money/service/payables.ts` and voucher state transitions |
| `NonNegativeReceivableAndPayable` | invariant | `groupReceivables` in `src/modules/money/service/receivables.ts` and `payablesByPartner` in `src/modules/money/service/payables.ts` |
| `VoucherProgress` | liveness | `approveVoucher` and `cancelVoucher` in `src/modules/money/service/vouchers.ts` |

## Drift checks

The drift test reads the three `.tla` files and their `.cfg` files, parses the state strings from the
TypeScript sources, and compares both with this document. It also calls the services named above. It
does not read the model's guard expressions: the specs carry states, transitions, and the invariants
listed in each `.cfg`, while service-level guards (active customer, brand, permissions, per-line price
and MOQ) live in the service and its tests.
