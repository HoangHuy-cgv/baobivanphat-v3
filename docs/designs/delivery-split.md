# Design gate: short delivery and a full goods return

## 1. What this document is

A design-gate record, not a specification. The first draft of this feature was written outside the
repository, reviewed by a fresh-context reviewer, and found to contradict the v3 model in six places
and to leave four business decisions open. The draft is discarded.

This revision records three things: the evidence behind each reviewer finding, the operator's answers
to every open decision on 2026-11-05, and the refusal register the implementation must satisfy.

## 2. The draft that was reviewed

The reviewed draft assumed a short delivery is handled by **creating a second sales order** with a
`parentOrderId`, and that the original order changes to a `giao một phần` state.

Both assumptions are wrong for v3 and are rejected here:

- `decisions.tsv` `v3-order-is-root-2026-11-01`: the sales order is the root document; receipts, work
  orders, print jobs, deliveries, and cash allocations are child documents of one order, and many of
  each per order is the normal case.
- `flow.md` §6: deliveries are their own documents; one line may have many deliveries; a delivery
  batch follows the customer's need and what is ready to hand over.
- `flow.md` §2: the line carries ordered, received, produced, delivered, locked, and remaining, so a
  partial handover is a quantity on a child document, not a new order and not a new order state.

A short delivery therefore needs **no new entity and no new sales-order state**. It needs the existing
delivery document to be posted with less than the remaining quantity, and the existing settlement and
refund rules to apply.

## 3. Findings, opened and verified

Every row was checked on 2026-11-05 by opening the cited section. The status is the verified result,
not the author's claim. Nine findings were confirmed and one was refuted. One confirmed row also needed
a money sentence corrected in `money.md` §3.2.

| # | Finding raised by the reviewer | Verified status | Evidence |
| :--- | :--- | :--- | :--- |
| F1 | A second order with `parentOrderId` is the wrong shape | Confirmed. The draft was wrong | `decisions.tsv` `v3-order-is-root-2026-11-01`; `flow.md` §6 |
| F2 | Money on a partial handover is undecided | Confirmed. Decided for every delivery, because the lock lands before delivery on every line | `flow.md` §2.1 and §7; `money.md` §3.1; `example-order.md` §4 |
| F3 | The remainder has no exit condition | Confirmed open, then closed by D2 with no expiry | `flow.md` §1 has a 15-day rule for an unset draft only; `glossary.md` §17 |
| F4 | Stock is accepted with nothing to deliver | Confirmed, a deliberate v3 rule | `flow.md` §6; `glossary.md` §17 |
| F5 | Stock is deducted at actual handover | Confirmed | `flow.md` §2 and §6; `glossary.md` §14 |
| F6 | Multi-line behaviour is unspecified | Confirmed closed. Every line carries its own delivered and remaining | `flow.md` §2 |
| F7 | A new `giao một phần` state ripples through tracking | Confirmed. No such state exists | `flow.md` §6; `glossary.md` §2 |
| F8 | Customer consent is missing when the remainder ships later | Confirmed open, then closed by D1 | No consent field or document exists; `flow.md` §6 |
| F9 | Can a partly delivered order still be cancelled | Confirmed. `flow.md` §8 answers it, and one sentence in `money.md` §3.2 needed correcting | `flow.md` §8; `money.md` §3.2 |
| F10 | Wholesale handling is referenced but not described | Refuted. No business doc references a wholesale case | Grep of `docs/business`; `decisions.tsv` `v3-price-on-product-snapshot-on-line-2026-11-03`; §4 D3 |

## 4. Decisions, answered 2026-11-05

Each answer below is the operator's. The register in §5 follows from it.

**D1, who decides a short handover. Answered C.** No separate approval. The person who confirms the
delivery note confirms the shortfall with it, Sales or an accountant as `flow.md` §6 already states.
`money.md` §3.1 computes the refund at that confirmation, and a cash refund still needs a Director
approval under `money.md` §3.3. The `short_delivery_unapproved` refusal is deleted.

**D2, does the remainder expire. Answered A.** No expiry. The line stays open and waits, matching
`flow.md` §6, and the `short_delivery_expired` refusal is deleted. A short delivery the customer never
completes keeps the order in the tracking list, because `full` needs the delivered quantity and
`money.md` §5 keeps a paid order there until it is full. The only exit is a manual cancel under
`money.md` §3.2.

**D3, does a wholesale line follow the same rule. Answered A.** There is no wholesale case. The word
appears only inside this design document, and the price model holds one current selling price per
product with no volume tier. Every line follows one rule, so the register gains no wholesale branch.
The older `decisions.tsv` row that speaks of a price list is superseded on that wording by
`v3-price-on-product-snapshot-on-line-2026-11-03`.

**D4, what happens after a full return. Answered, and it replaces the open question.** The operator
states the real cases are a completed delivery or the whole batch coming back. A customer never keeps
part of a batch and then cancels, so that branch is not built. The return itself has these answers.

- The document is a `delivery` with `is_return` and `return_against`, never a second document type.
- The label is **Phiếu thu hồi hàng**.
- It reuses the three existing return reasons and needs one photo.
- The warehouse drafts it and an accountant confirms it.
- The returned goods are written off as waste. They enter no stock group, write no stock movement, and
  are never resold, whatever the product group.
- The row carries the quantity the warehouse counted, which may be lower than the delivered quantity of
  the row it reverses. The difference is the company's write-off, so it writes no stock row and changes
  no amount.
- The refund is on the whole delivered value, and the Director cancels the order after the return rows
  post.

## 5. Refusal register

The placeholder is gone. These four rows are the whole register, and each is implemented in `model/`
and `service/` before any `views/` file exists.

| Refusal | Condition | HTTP |
| :--- | :--- | :--- |
| `receiver_quantity_exceeds_produced` | a delivery exceeds what technicians reported as produced | 400 |
| `return_against_not_delivered` | a return row points at a delivery row that is not `delivery_done` | 400 |
| `return_quantity_exceeds_delivered` | a return row claims more than the remaining delivered quantity of the row it reverses | 400 |
| `return_reason_missing` | a return row carries no return reason | 400 |

Two refusals from the first draft are deleted because the answers removed the rules behind them.
`short_delivery_unapproved` and `short_delivery_expired` no longer exist.

## 6. The return branch, in one shape

A return is one `delivery` row per original `delivery_done` row it reverses, carrying `is_return`,
`return_against`, one of the three return reasons, one photo, and the counted quantity. The counted
quantity may be lower than the delivered quantity of the row it reverses. The difference is the company's
write-off, so it writes no stock row and changes no amount. One row per original document keeps
`return_against` pointing at a single row, the same shape `supply.md` §5.5 already uses for a supplier
return. Posting subtracts the counted quantity, and the order is cancelled once the rows post.

The money has one path. The return rows post first, then the Director cancels the order, and
`money.md` §3.4 returns the goods portion to the wallet on the whole delivered value. The short-delivery
refund in `money.md` §3.1 never fires on a return row, so a customer is not refunded twice for the same
goods.

Two permission rows land with the delivery module, when `permissions.ts` can move together with
`roles.md`. **Draft a customer return** is warehouse only, and **Confirm a customer return** is
accountant only. Both sit beside the existing delivery rows, and no role is widened today.

## 7. What the implementation must not do

- No second sales order, no `parentOrderId`, no order-level partial state.
- No approval gate and no expiry timer on a short delivery.
- No stock movement on a draft delivery, and none on a return, because the goods are waste.
- No wholesale branch.
- No new collection rule: the quantity lock already owns the amount to collect, and a short delivery
  after the lock already creates a refund.
- No second refund path: a return is refunded by the cancel in `money.md` §3.4, never by the
  short-delivery formula in §3.1 as well.
