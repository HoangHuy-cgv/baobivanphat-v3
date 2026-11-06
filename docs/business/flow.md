# Order flow

This file is the architecture of the two flows. State and quantity follow the ERPNext shape. The app
runs neither ERPNext nor Odoo.

Two records. The sales order, which is the root. The work order, which covers one line.
Neither record stores "the order is at step N".

Vocabulary is owned by `glossary.md`. Pouch construction is owned by `pouch-matrix.md`.

## 1. Sales order

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Same record, not yet an order. The product code does not exist yet. A line may have no unit price. |
| `sale` | Đã chốt | The customer agreed, or the product was already in the catalog with a price. The product code exists. The receivable opens. |
| `cancel` | Đã hủy | Terminal. |

The explicit **Gửi báo giá** action records `sent_at`. The first send also records `first_sent_at`; a later resend updates `sent_at` and never moves `first_sent_at`. An export or a print records neither. Sending is not a state.
There is no rejection note.

A draft with no deposit leaves the list 15 days after it was first sent unless every goods line carries a unit price. A draft whose every line is priced stays, and resending does not restart the clock. The `DH` code is not reissued ([platform.md §1](platform.md#1-codes)).

A draft is created with lines and no product code. A line whose product already carries a selling price snapshots that price at creation; a line without one stays unpriced until the price is entered through the sales screen ([roles.md §2](roles.md#2-matrix)). An order created when every line is priced is created straight as `sale`.

Confirming a draft refuses an unpriced line, a line whose product has no BOM, no selling price, or left the active list, an order whose customer left the active list, a missing brand on stock goods sold in bulk, a `laminated_pouch` line with no route, mixed routes on one order, and a missing design file on a printed order.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Create a draft with no goods line | refused with 400 `empty_order` |
| Create a draft for a partner that is no active customer | refused with 400 `invalid_customer` |
| Confirm a draft with a goods line that has no unit price | refused with 400 `line_missing_price` |
| Confirm a draft with a line whose product has no BOM version, no selling price, or left the active list | refused with 400 `product_not_saleable` |
| Confirm an order whose customer left the active list | refused with 400 `invalid_customer` |
| Confirm an order with a `tui_ngcs` or `single_film_pouch` line and no brand | refused with 400 `missing_brand` |
| Confirm an order with a `laminated_pouch` line that carries no route | refused with 400 `missing_route` |
| Confirm an order whose lines resolve to different routes | refused with 400 `mixed_route` |
| Confirm a printed order with no design file | refused with 400 `missing_design_file` |
| Confirm a `reprint` order when no completed order holds a design file to lock from | refused with 409 `reprint_lock_unresolved` |
| Confirm a draft as the warehouse, a technician, or a worker | refused with 403 `no_permission` |
| Send, price, confirm, or draft-cancel outside `draft`; confirmed-cancel outside `sale`; new file or edit on a `cancel` order | refused with 400 `invalid_order_state` |

Two computed flags, neither stored:

- `full` — delivered quantity reached the locked quantity, or the ordered quantity when no lock exists.
- `completed` — the order is `full` **and** nothing is left to collect.

An order that is delivered but unpaid stays in the tracking list, and so does one that is paid but not
delivered. Only both together finish it.

A catalog product that already has a price is created as `sale`. A product that is not in the catalog
is created as `draft`, and its product code `SP-#####` is created when the record becomes `sale`.

### 1.1 Correction after submission

A `sale` order is corrected in two tiers, learned from ERPNext.

**Tier 1, update items.** The Director and the workshop manager may change the quantity, unit price,
or delivery date of a line, add a line, or remove a line that has not been received, produced, or
delivered. Every such change is written to the change log with a reason. The accountant may not. The
row shape is owned by [platform.md §2](platform.md#2-change-log).

**Tier 2, cancel and amend.** Anything outside tier 1 — the customer, the payment mode, the brand, the VAT
rate, the product on a line — is changed by cancelling the order and amending it. Amend creates a new `DH`
code linked to the cancelled one through `amended_from`. A cancelled order is never edited back to life.

Sales fills the draft and stops editing once it is sent for a price. A draft edit by Sales after the first send is refused. The Director, the workshop manager, and the accountant keep the draft action until the first order-driven purchase order, which freezes the record for Sales and the accountant.

A line on an open print job cannot be edited or removed until it is taken off that job. `tui_ngcs` has no
order-driven purchase order, so its print job is its only lock. `single_film_pouch` is usually already
locked by its purchase order.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Sales edits a draft after it was sent for a price | refused with 403 `no_permission` |
| Sales or the accountant edits a sale after the first order-driven purchase order | refused with 403 `no_permission` |
| Anyone but the Director or the workshop manager updates items on a confirmed order | refused with 403 `no_permission` |
| A tier 1 edit with no reason | refused with 400 `missing_reason` |
| A tier 2 field changed by edit instead of cancel and amend | refused with 400 `needs_cancel_amend` |

## 2. Line quantities

Each goods line stores ordered, received, produced, delivered, locked, and remaining.

| Quantity | Truth | Rule |
| :--- | :--- | :--- |
| ordered | the line | greater than zero |
| received | `receipt` rows in `receipt_done` | sum |
| produced | last existing work step that reported | sum of good output |
| delivered | `delivery` rows in `delivery_done` | sum, a return row counts negative |
| locked | the accountant's quantity lock | one per line, no override |
| remaining | locked, or ordered when no lock | minus delivered |

Only `receipt_done` adds received quantity. A `delivery_done` row adds delivered quantity, and one
carrying `is_return` subtracts it. A document in `cancel` adds nothing.

### 2.1 Quantity lock

The accountant records the quantity lock to fix what will be delivered, and therefore what will be
collected. It is taken at the **first** of these moments that applies, and the later ones are skipped:

1. after the last production step: cut output for a cut line, laminate output metres for a roll
2. before the first accessory step
3. before delivery

A line with no production step is locked before delivery, on its booked quantity. `trading` and
`combine` are locked that way too, so every line ends up with a lock.

The lock fixes the commercial quantity, and the amount to collect changes from `order_total` to
`settlement_total`. The sales record does not change state.

| Group and route | `settlement_qty` |
| :--- | :--- |
| `laminated_pouch` `in_house` | sum of cut output |
| `laminated_roll` | sum of laminate output metres, up to produced, which may exceed the ordered metres |
| `laminated_pouch` `combine` | booked quantity |
| `laminated_pouch` `trading` | booked quantity |
| `tui_ngcs` | booked quantity |
| `single_film_pouch` | booked quantity |

A roll is measured in the same unit as its material, and its output may exceed what was ordered, up to
what the laminate step produced. The excess settles at the higher figure at the lock, and a delivery
above the ordered metres needs the accountant's confirmation before it posts. A cut
line can exceed the order, and the excess is settled at the lock and confirmed at delivery.

The lock is recorded before spout when the line has a spout, and before delivery of that batch when it
does not.

## 3. Receipts

Receipts are their own documents. One line may have many receipts.

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `receipt_draft` | Nháp phiếu nhận | Not posted. |
| `receipt_done` | Đã nhập | Posted. Adds received quantity. A correction is a supplier return. |
| `cancel` | Đã hủy | Void. |

Partial receipt is allowed and keeps the line open. Over-receipt is blocked absolutely: no tolerance and no
tolerance branch. A correction after posting
is a supplier return, never an edit. A posted receipt is never voided: a wrong one is fixed only by a
supplier return, and there is no void flow. (Decision `v3-posted-docs-immutable-2026-11-06`.)

The warehouse drafts a receipt with the counted quantity; an accountant posts it. A draft adds no stock and
opens no payable.

A partial receipt may be enough for QLSX to start. QLSX creates a work order once material is in stock; the
open remainder of the purchase order simply stays open.

## 4. Work orders

A work order covers one order line. **QLSX decides when to create it and how large a run to make**, from the
need and from the material already in stock. A supplier's delivery batches do not decide it, and a receipt
never creates one. A line may carry several work orders, and several lines may run at once; they share one
skip set.

### 4.1 Two origins

| Origin | Belongs to | Output |
| :--- | :--- | :--- |
| `sales` | one `sales_order_line` | the customer |
| `stock` | an informal shortage report, outside the app; no sales order | `stock_balance` |

A `stock` work order exists for a stocked bulk product (`tui_ngcs`) that the company builds ahead of
demand. It starts from an informal warehouse report, never from a document, it never carries an accessory
step, and its output is
never assigned to a customer. [glossary.md §4](glossary.md#4-work-order-origins) owns the full definition.

### 4.2 States

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Nháp lệnh | QLSX created it. The skip set is stored and is not reopened. Nothing issued yet. |
| `ready` | Sẵn sàng | Submitted. Material was issued from stock at this moment and the floor may start. |
| `in_progress` | Đang làm | Running on the floor. At least one step reported output. |
| `done` | Xong | The last work step that exists on this order is finished. |
| `cancel` | Đã hủy | Void. Any issued material returns with `issue_return`. |

A work order does not reserve. Submitting it issues the material it needs and stock drops at once. If
stock cannot cover the issue, the submit is refused and the order stays `draft`.

### 4.3 Steps

Work steps are `laminate`, `cut`, `fit_spout`, `fit_handle`, `fit_tag`. The group, the route,
and the line spec decide which steps exist. The skip set is frozen at creation and is not reopened.
A missing step found later is a new work order.

A step may run only up to the quantity the previous step reported. Cut may use laminated metres before
laminate finishes. Spout may use cut pieces before cut finishes.

`laminate` reports metres at the finished width, so splitting needs no separate card. The cut conversion,
the waste figure, and the accessory rules are owned by
[supply.md §8.2](supply.md#82-target-width-and-cut-pitch) and [supply.md §8.4](supply.md#84-accessories).

### 4.4 Execution

One card belongs to one technician. The technician claims it on the phone, and from then on it is theirs:
nobody else can take it, and no timer ever frees it. A card may run for several days.

- The holder may pause a card and resume it. A paused card does not occupy the machine, so a rush card can
  run in its place. A paused card stays with its holder when that holder signs out. Nothing frees it on a timer.
- A step has a capacity: `laminate` one running card, `cut` three, an accessory step no limit. A claim is
  refused when every slot of that step is taken, and a paused card frees its slot.
- The waiting queue of a step is FIFO, the newest at the bottom. A `priority` card goes ahead of the waiting
  cards; only the workshop manager, the accountant and the Director may set that flag.
- Floor helpers do not use the app and are not recorded on the card.
- A partial report does not finish the step. Marking the step done finishes it.
- The workshop manager may correct a wrong report; the correction is logged and the step is never reopened.
- If the holder cannot finish, the workshop manager or the Director completes the card with the quantity they
  enter and a reason. Completing is a closure, not a transfer: the card is never reassigned.

**QLSX issues the work order once, at the laminate step.** The later cards open by themselves when the
previous step reports finished; nobody creates them by hand. The sales order state does not change.

Intermediate semi-finished goods between machines are tracked as WIP under `BTP-[MO]-[step]`. Scrap is
recorded as actual quantity by the technician at the machine; the BOM is 100 % net and carries no scrap
factor.

A rework is a new work order with a reason. It never reopens a finished step.

- Claim notification is Telegram only. One group carries one forum topic per operation step. The Director
  creates the group and the topics in advance and staff only use them. The workshop manager sees the same message.
- The message is one way. The app posts it and nobody replies. The technician taps the link and works in the app.
  The message carries the customer name, the product name, and the quantity with the unit the step uses, and it
  never carries a document code. The shape is: Thẻ mới: Công đoạn - Tên khách hàng - Tên sản phẩm - 5.000 túi.
  Bấm để nhận. A laminate step shows metres and a cut step shows pouches.

### 4.5 Kanban

Columns are the work steps that were not skipped. One card is one job card of one work order. The card
shows the line, the step target, and the quantity ready. It never shows money. Dragging a card does not
change quantity.

## 5. Print jobs

Silk screen is a print job, not a work step and not a purchase order. Rotogravure and offset sit inside
the purchase. [supply.md §5](supply.md#5-procurement) owns shape, dispatch, return, write-off, and payable.

## 6. Deliveries

Deliveries are their own documents. One line may have many deliveries. **A delivery batch follows the
customer's need and what is ready to hand over**; it is not tied to a production run and not tied to an
accessory batch.

`tui_ngcs` normally ships from stock, so the customer waits only for the silk print and the accessories.
When stock is zero the order is still confirmed, priced, and paid: a customer who wants that exact bag
accepts the wait, and the delivery waits for a stock run rather than for permission. ERPNext keeps such an
order at `To Deliver`; v3 keeps it at `sale`.

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `delivery_draft` | Nháp phiếu giao | Not handed over. |
| `delivery_done` | Đã giao | Handed over. Needs at least one proof photo, kept 60 days. Adds delivered quantity, and a return row subtracts it. |
| `cancel` | Đã hủy | Void. |

The receiver is the customer role's name from the partner record. There is no separate field for who
signed, because in practice the same name is typed every time.

A delivery follows the ordered quantity, except where the floor reported more: a cut branch delivers up to
the actual after-cut output, and a `laminated_roll` delivers up to the produced metres. There is no
percentage ceiling. Three caps apply:

- on a cut branch, delivery cannot exceed the cut output the technicians reported
- on a `laminated_roll` line, delivery cannot exceed the laminate output metres the technicians reported
- on every other line, delivery cannot exceed the ordered quantity; `single_film_pouch` has no work
  order, so its delivery cannot exceed received, and a `trading` line with a tag card is still capped by
  received, because the tag adds no quantity

A delivery that exceeds the locked or ordered quantity needs the accountant's confirmation before it is
posted. The confirmation is logged. In practice the overrun runs to about 20 % on a cut line; the system
enforces no percentage and the accountant decides each case.

The warehouse or Sales drafts a delivery with its photo; Sales or an accountant confirms it. A draft moves no stock.

1. Photo upload. A delivery note whose photo has not finished uploading is not saved. The draft stays open. The photo is capped at 5 MiB. The client retries three times. An interrupted upload does not resume.

A customer return is the whole batch coming back. It is one `delivery` row per original row it reverses,
carrying `is_return`, `return_against`, one of the three return reasons, one photo, and the quantity the
warehouse counted. The counted quantity is informational only: it proves the goods came back and settles
no amount, so a lower count than the delivered quantity changes nothing the customer gets back. The
warehouse drafts the row and an accountant confirms it. Posting subtracts the whole delivered quantity
of the row it reverses. The
returned goods are waste: they enter no stock group, write no stock movement, and are never resold. A
`tui_ngcs` comes back with the customer's brand printed on it by the silk step, so it cannot be sold to
anyone else. Once the return rows post, the Director cancels the order ([§8](#8-cancel)), and the refund
is on the whole delivered value.

## 7. Money hooks

Money is not a state. This file only states when a document touches money; `money.md` owns the amounts.

- A prepaid `sale` opens the receivable at the order total. A postpaid order opens it at delivery.
- The quantity lock switches the amount to collect from order total to settlement total.
- A prepaid order with **nothing received** proceeds nowhere: no purchase, no work order, no print dispatch. Below the required deposit, the accountant decides. At or above it, the app advances on its own.
- `delivery_done` recognises revenue at the delivered value.
- A short delivery after the lock creates a refund.
- `receipt_done` opens a supplier payable on the received quantity.

## 8. Cancel

A confirmed order can be cancelled, but not while it still owns live children. The system refuses the
cancel and lists what is still open. Children are cancelled newest first: deliveries, print job lines,
work orders, purchase orders, receipts. The Director authorises the whole action.

Cancelling a child is not paperwork: an open print job must be taken off the line, a running work order
must be stopped and its issued material returned, an unreceived purchase order must be cancelled.

If an order is cancelled while work is in progress, all downstream steps stop immediately. Material and
conversion cost already incurred for completed WIP, plus print tool charges, are claimed against the
customer deposit. Any allocated money above that total returns to the wallet. The accountant may pay the
remainder out with a payment voucher.

Cancelling a draft needs no reason and writes no note. Cancelling a confirmed order needs the Director;
any other role is refused, and so is a cancel while live children remain. The refusal lists the open
children newest first: deliveries, print job lines, work orders, purchase orders, receipts. Until those
modules land, the listing carries only noted order-driven purchases and no second source.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Anyone but the Director cancels a confirmed order | refused with 403 `no_permission` |
| The Director cancels a confirmed order with live children | refused with 409 `live_children`, listing the open children newest first |
