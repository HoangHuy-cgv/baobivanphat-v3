# Design gate: short delivery on a sales order

## 1. What this document is

A design-gate record, not a specification. It exists because a first draft of this feature was written
outside the repository, reviewed by a fresh-context reviewer, and found to contradict the v3 model in
six places and to leave four business decisions open.

The draft is discarded. What survives is this: the open decisions, the evidence that closes the rest,
and the refusal register the implementation must satisfy.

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

## 3. Findings vs existing decisions

Every status in the third column is the author's claim, not evidence. A coding agent must open the cited
file and section and confirm or refute each row before trusting it. A row that is confirmed only because
this table says so has not been checked.

| # | Finding raised by the reviewer | Claimed status (verify) | Evidence |
| :--- | :--- | :--- | :--- |
| F1 | A second order with `parentOrderId` is the wrong shape; consider partial fulfillment on the existing order | Closed — draft was wrong | `decisions.tsv` `v3-order-is-root-2026-11-01`; `flow.md` §6 |
| F2 | Money on a partial handover is undecided | Closed for the post-lock case | `flow.md` §2.1 quantity lock; §7 money hooks; `money.md` §3.1 short delivery |
| F3 | The remainder has no exit condition | Open | see D2 |
| F4 | The draft treats the symptom; stock is accepted with nothing to deliver | Closed — this is a deliberate v3 rule | `flow.md` §6: a `tui_ngcs` order with zero stock is still confirmed, priced, and paid; the customer accepts the wait |
| F5 | Stock is deducted at actual handover, not at order confirmation | Closed — already the rule | `flow.md` §2: only `delivery_done` adds delivered quantity; §6: a draft moves no stock |
| F6 | Multi-line behaviour is unspecified | Closed | `flow.md` §2: every goods line carries its own delivered and remaining |
| F7 | A new `giao một phần` state ripples through tracking, reporting, cancel rights | Closed — no such state exists | `flow.md` §6 delivery states; no partial state in `glossary.md` §2 |
| F8 | Customer consent is missing when the remainder ships later | Open | see D1 |
| F9 | Can a partly delivered order still be cancelled | Closed | `flow.md` §8: a confirmed order cannot be cancelled while it owns live children; children are cancelled newest first |
| F10 | Wholesale handling is referenced but not described | Open — wording only | see D3 |

## 4. Open decisions (operator)

Each decision is business-only and blocks the refusal register below. No option is presumed.

**D1 — Who decides the fate of the short remainder before the quantity lock?**

- A. Sales proposes, the accountant confirms.
- B. The customer accepts or rejects the shortfall before the delivery is posted.
- C. The remainder carries to the next delivery batch with no approval step.

**D2 — Does an undelivered remainder expire?**

- A. No expiry. The line stays open and waits (matches `flow.md` §6 today).
- B. Expiry after a fixed number of days, then cancel the remainder and refund.
- C. Expiry is agreed per customer.

**D3 — Does a wholesale line follow the same short-delivery rule as retail?**

- A. Yes, one rule for every line.
- B. No, wholesale is decided case by case by the Director.

## 5. Refusal register

Placeholder. Every row is written only after D1–D3 are answered, then implemented in `model/` and
`service/` before any `views/` file exists.

| Refusal | Condition | HTTP |
| :--- | :--- | :--- |
| `short_delivery_unapproved` | delivery posts less than remaining with no approval recorded | 403 |
| `short_delivery_expired` | a delivery is posted against a remainder that D2 expires | 409 |
| `receiver_quantity_exceeds_produced` | where technicians reported a quantity and delivery exceeds produced | 400 |

## 6. What the implementation must not do

- No second sales order, no `parentOrderId`, no order-level partial state.
- No stock movement on a draft delivery.
- No new collection rule: the quantity lock already owns the amount to collect, and a short delivery
  after the lock already creates a refund.
