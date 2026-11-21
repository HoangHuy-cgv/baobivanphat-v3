# Statecharts and TLA+ models

This document is the user-facing statechart and the formal model map for the three core business
lifecycles of Bao Bi Van Phat v3: quotation to sales order, sales order with supply and fulfillment,
and cash voucher allocation. The executable models live in `docs/tech/tla/`. Each model is checked by
TLC with safety invariants and a temporal liveness property.

Run all three models:

```sh
/home/ubuntu/.local/bin/java -XX:+UseParallelGC -cp /home/ubuntu/.local/share/tla/tla2tools.jar \
  tlc2.TLC -workers 1 -cleanup -config docs/tech/tla/QuotationToOrder.cfg docs/tech/tla/QuotationToOrder.tla
/home/ubuntu/.local/bin/java -XX:+UseParallelGC -cp /home/ubuntu/.local/share/tla/tla2tools.jar \
  tlc2.TLC -workers 1 -cleanup -config docs/tech/tla/OrderAndFulfillment.cfg docs/tech/tla/OrderAndFulfillment.tla
/home/ubuntu/.local/bin/java -XX:+UseParallelGC -cp /home/ubuntu/.local/share/tla/tla2tools.jar \
  tlc2.TLC -workers 1 -cleanup -config docs/tech/tla/CashAndAllocation.cfg docs/tech/tla/CashAndAllocation.tla
```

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

Safety. `QuotationNotConvertible` says only a `priced` quotation with recorded price and MOQ can
convert. It maps to the three service refusals `quotation_not_convertible`, `line_missing_price`, and
`below_moq`. `UniqueConvertedOrder` says one quotation mints at most one order, enforced by the
`convertedOrderId` guard and the `sales_order_quotation_unique` index. `ConvertedQuotationImmutable`
says a converted quotation keeps the price snapshot it gave its order, because `priceQuotation`
accepts only `pending_price`.

Liveness. `QuotationTermination` says every `pending_price` or `priced` quotation eventually reaches
`converted`, `rejected`, `expired`, or `cancel`. Each non-terminal state has an enabled step, and the
model adds a stuttering `Terminated` step so TLC sees no false deadlock.

## 2. Sales order, purchase order, and print job

```mermaid
stateDiagram-v2
    [*] --> so_draft : createOrder or convertQuotation
    so_draft --> so_draft : updateOrder<br/>guard: no live child locks the line
    so_draft --> so_sale : confirmOrder<br/>guard: Gate 1 passes<br/>prepaid: deposit paid and print tool paid<br/>postpaid and credit: no deposit
    so_draft --> so_cancel : cancelDraft<br/>guard: orderPaid = 0<br/>action: unlink draft allocations
    so_sale --> so_sale : record production, delivery, or supply child
    so_sale --> so_completed : completion<br/>guard: every line is delivered<br/>guard: no live child remains<br/>guard: Gate 2 receivable is 0, or payment mode is credit
    so_sale --> so_cancel : cancelConfirmed<br/>guard: no live child and orderPaid = 0<br/>action: unlink draft allocations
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
    pj_job_draft --> pj_cancel : cancelPrintJob<br/>guard: no return, no write-off, and no supplier payment
    pj_sent --> pj_partial : recordPrintReturns<br/>guard: some sent quantity is still open
    pj_sent --> pj_closed : recordPrintReturns<br/>guard: returned plus damaged covers sent
    pj_partial --> pj_partial : recordPrintReturns<br/>guard: some sent quantity is still open
    pj_partial --> pj_closed : recordPrintReturns<br/>guard: returned plus damaged covers sent
    pj_sent --> pj_cancel : cancelPrintJob<br/>guard: no return, no write-off, and no supplier payment
    pj_partial --> pj_cancel : cancelPrintJob<br/>guard: no return, no write-off, and no supplier payment
    pj_closed --> [*]
    pj_cancel --> [*]
```

Safety. `Gate1PrepaidInvariant` says a prepaid order reaches `sale` only after the deposit and the
print tool fee are paid; `gate1Refusal` returns `gate1_prepaid_unpaid` or `print_tool_unpaid`.
`CompletionGate2` says completion needs every line delivered, no live child, and a zero receivable
unless the order is credit; `gate2Refusal` and `isCompleted` own it. `CloseShortOnlyFromPartialReceipt`
says close-short is accepted only from `partial_receipt`; `closePurchaseOrderRecord` refuses any other
state. `NoCancelWithLiveChildrenOrPostedMoney` says a cancelled order has no live child (a draft-origin
cancellation also carries no receivable), a cancelled purchase order has no posted receipt and no supplier
payment, and a cancelled print job has no return or write-off. The service guards add the posted-money arm
to every cancel path. `cancelDraft` and `cancelConfirmed` both refuse `amount_below_paid` and unlink draft
allocations, so a posted customer receipt never survives its order. `cancelPurchaseOrderRecord` and
`cancelPrintJobRecord` both refuse `po_has_payments` when a posted supplier payment is still allocated.

Liveness. `OrderTermination`, `PurchaseTermination`, and `PrintTermination` say every open order,
purchase order, and print job eventually reaches a terminal state. The only event that can block a
terminal state is a missing payment or a missing receipt, and both have an enabled step in the model.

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

Safety. `ReceiptConservation` says a posted customer receipt keeps
`allocatedAmount + unallocatedAmount + refundedAmount = voucherAmount`; `computeUnallocatedAmount`
and `assertAllocationsWithinAmount` implement the arithmetic. `NoEffectiveAllocationToCancelled` says
a posted allocation never targets a cancelled document; `assertOrderTargetsValid` and
`assertSupplierTargetsValid` refuse a cancelled target at creation and approval, and a cancelled
voucher stops being effective because only a posted voucher counts. `NonNegativeReceivableAndPayable`
says order receivables and supplier payables never go negative; the allocation guards cap each line at
the remaining credit (`allocation_exceeds_amount`, `allocation_exceeds_payable`).

Liveness. `VoucherProgress` says every draft voucher can reach `posted` or `cancel`; `approveVoucher`
and `cancelVoucher` provide the two steps, and weak fairness makes one of them eventual.

## Spec to code traceability

| Model element | Kind | Code surface | Test |
| :--- | :--- | :--- | :--- |
| `QUOTATION_STATES` | state constant | `src/modules/sales/model/quotation.ts` | state constant drift |
| `Price` | transition | `priceQuotation` in `src/modules/sales/service/quotations.ts` | quotation conversion flow |
| `Convert` | transition | `convertQuotation` in `src/modules/sales/service/quotations.ts` | quotation conversion flow |
| `Reject` and `Expire` | transition | `rejectQuotation`, `expireIfNeeded` in `src/modules/sales/service/quotations.ts` | quotation expiry and state parse |
| `Cancel` | transition | `cancelQuotation` in `src/modules/sales/service/quotations.ts` | quotation state parse |
| `QuotationNotConvertible` | invariant | `convertQuotation` state guard and line price guard | quotation conversion flow |
| `UniqueConvertedOrder` | invariant | `convertedOrderId` guard and `sales_order_quotation_unique` | quotation conversion flow |
| `ConvertedQuotationImmutable` | invariant | `priceQuotation` accepts only `pending_price` | quotation conversion flow |
| `QuotationTermination` | liveness | `isQuotationExpired` and every terminal service path | quotation expiry and state parse |
| `ORDER_STATES` | state constant | `src/modules/sales/model/order.ts` | state constant drift |
| `ConfirmOrder` and `Gate1PrepaidInvariant` | transition and invariant | `gate1Refusal` and `confirmGate` in `src/modules/sales/model/order.ts` | order gate model |
| `CompletionGate2` | invariant | `gate2Refusal`, `isCompleted`, `canDeliver` in `src/modules/sales/model/order.ts` | order gate model |
| `CancelDraftOrder` | transition | `cancelDraft` in `src/modules/sales/service/cancel.ts` | sales order cancel guards |
| `CancelSaleOrder` | transition | `cancelConfirmed` in `src/modules/sales/service/cancel.ts` | sales order cancel guards |
| `NoCancelWithLiveChildrenOrPostedMoney` | invariant | `cancelDraft`, `cancelConfirmed`, `cancelPurchaseOrderRecord`, `cancelPrintJobRecord` | sales order cancel guards and supply cancel guards |
| `PURCHASE_ORDER_STATES` | state constant | `src/modules/supply/model/supply.ts` | state constant drift |
| `ReceiveMore` | transition | `receiveGoods` and `postDraftReceipt` in `src/modules/supply/service/purchase-orders.ts` | purchase order lifecycle |
| `CloseShortOnlyFromPartialReceipt` | invariant | `closePurchaseOrderRecord` in `src/modules/supply/service/purchase-orders.ts` | purchase order lifecycle |
| `PRINT_JOB_STATES` | state constant | `src/modules/supply/model/supply.ts` | state constant drift |
| `SendJob` and `RecordReturn` | transition | `sendPrintJobRecord` and `recordPrintReturns` in `src/modules/supply/service/print-jobs.ts` | print job lifecycle |
| `CancelPrintJob` | transition | `cancelPrintJobRecord` in `src/modules/supply/service/print-jobs.ts` | print job cancel guards |
| `OrderTermination`, `PurchaseTermination`, `PrintTermination` | liveness | the terminal states above | lifecycle drift |
| `VOUCHER_STATES` | state constant | `src/modules/cash/model/voucher.ts` | state constant drift |
| `Post` | transition | `approveVoucher` and `initialVoucherState` in `src/modules/money/service/vouchers.ts` | voucher state model |
| `CancelVoucher` | transition | `cancelVoucher` in `src/modules/money/service/vouchers.ts` | voucher ledger actions |
| `AllocateReceipt` | transition | `allocateVoucherToOrder` in `src/modules/money/service/vouchers.ts` | receipt conservation |
| `UnlinkReceipt` | transition | `unlinkVoucherLine` in `src/modules/money/service/vouchers.ts` | receipt conservation |
| `RefundReceipt` | transition | `createCashRefund` in `src/modules/money/service/refunds.ts` | receipt conservation |
| `AllocatePurchasePayment` | transition | `assertSupplierTargetsValid` in `src/modules/money/service/payables.ts` | supplier payable guard |
| `ReceiptConservation` | invariant | `computeUnallocatedAmount` and `assertAllocationsWithinAmount` in `src/modules/cash/model/voucher.ts` | receipt conservation |
| `NoEffectiveAllocationToCancelled` | invariant | `assertSupplierTargetsValid` in `src/modules/money/service/payables.ts`, `unlinkDraftOrderAllocations` in `cancelDraft` and `cancelConfirmed`, and voucher state transitions | supplier payable guard and sales order cancel guards |
| `NonNegativeReceivableAndPayable` | invariant | `groupReceivables` in `src/modules/money/service/receivables.ts` and `payablesByPartner` in `src/modules/money/service/payables.ts` | receivable and payable bounds |
| `VoucherProgress` | liveness | `approveVoucher` and `cancelVoucher` in `src/modules/money/service/vouchers.ts` | voucher state model |

## Drift checks

The drift test reads the three `.tla` files and their `.cfg` files, parses the state strings from the
TypeScript sources, and compares both with this document. It also calls the real domain and service
functions named above, so a state or guard that moves without a model change fails the gate.
