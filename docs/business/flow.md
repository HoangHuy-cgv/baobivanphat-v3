# Order flow

This file is the architecture of the two flows. State and quantity follow the ERPNext shape. The app
runs neither ERPNext nor Odoo.

Two records. The sales order, which is the root. The work order, which covers one line.
Neither record stores "the order is at step N".

Vocabulary is owned by `glossary.md`. Pouch construction is owned by `catalog.md`.

## 1. Sales order

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Quotation. Same record, a line selects a catalog product and may have no unit price yet. |
| `sale` | Đã chốt | The customer agreed, or every line was already priced at creation. The receivable opens. |
| `cancel` | Đã hủy | Terminal. |

Dead drafts are closed manually via `cancel` (`draft → cancel`; there is no separate `sent_at` button/column and no 15-day auto-purge job). The `DH` code is never reused ([glossary.md §15](glossary.md#15-codes-and-change-log)).

Every order line selects a product from the catalog (`product_id`). A line whose product already carries a selling price snapshots that price at creation; a line without one stays unpriced until the price is entered through the sales screen ([roles.md §2](roles.md#2-matrix)). An order created when every line is priced and passes the confirm gate is created straight as `sale`.

Confirming a draft refuses an unpriced line (`unit_price === null`), a line whose product left the active list (`status = inactive`), a line that requires manufacturing/accessories (`in_house`, `laminated_roll`, `tui_ngcs`, `combine`, or `trading` with `tag`) when that product has no BOM, an order whose customer left the active list, a missing brand on stock goods sold in bulk (`tui_ngcs`, `single_film_pouch`), a `laminated_pouch` line with no route, mixed routes on one order, and a missing design file on a printed order. Products bought as finished goods with no workshop step (`single_film_pouch`, `trading` without `tag`) do not require a BOM, and custom products do not require a pre-filled catalog `selling_price` as long as the order line itself is priced (`unit_price > 0`). On a `reprint` order, if `design_file_key` is not already attached on the order, confirming resolves the design file from the most recent completed order of that product (and refuses with 409 `reprint_lock_unresolved` only when neither the order nor prior completed orders carry a design file).

Must reject:

| Attempt | Result |
| :--- | :--- |
| Create a draft with no goods line | refused with 400 `empty_order` |
| Create a draft for a partner that is no active customer | refused with 400 `invalid_customer` |
| Confirm a draft with a goods line that has no unit price | refused with 400 `line_missing_price` |
| Confirm a draft with a line whose product left the active list, or requires manufacturing/accessories and has no BOM | refused with 400 `product_not_saleable` |
| Confirm an order whose customer left the active list | refused with 400 `invalid_customer` |
| Confirm an order with a `tui_ngcs` or `single_film_pouch` line and no brand | refused with 400 `missing_brand` |
| Confirm an order with a `laminated_pouch` line that carries no route | refused with 400 `missing_route` |
| Confirm an order whose lines resolve to different routes | refused with 400 `mixed_route` |
| Confirm a printed order with no design file | refused with 400 `missing_design_file` |
| Confirm a `reprint` order with no attached design file and no completed order holding a design file to inherit | refused with 409 `reprint_lock_unresolved` |
| Confirm a draft as the warehouse, a technician, or a worker | refused with 403 `no_permission` |
| Price, confirm, or draft-cancel outside `draft`; confirmed-cancel outside `sale`; new file or edit on a `cancel` order | refused with 400 `invalid_order_state` |

Two computed flags, neither stored:

- `full` — delivered quantity reached the settled quantity (`produced > 0 ? produced : ordered`).
- `completed` — the order is `full` **and** nothing is left to collect.

An order that is delivered but unpaid stays in the tracking list, and so does one that is paid but not
delivered. Only both together finish it.

### 1.1 Editing a draft or confirmed order

While an order is in `draft`, Sales, the accountant, the workshop manager, and the Director may edit it freely until it is confirmed to `sale`.

On a confirmed `sale` order:

1. **Before any child document (`purchase_order`, `work_order`, `print_job`) exists**: The Director, the workshop manager, or the accountant may edit the order fields and lines directly, with a reason recorded in `change_log`.
2. **Once a child document exists (`line_locked_by_child`)**: Direct edits to locked lines/order fields are refused with 400 `line_locked_by_child`. If the order must be replaced, the Director cancels the live children newest first, cancels the order (`cancel`), and creates a new order if needed. A cancelled order is never edited back to life.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Anyone updates a confirmed order after a child purchase order, work order, or print job exists | refused with 400 `line_locked_by_child` |
| Anyone without confirmed-order edit authority updates a confirmed order | refused with 403 `no_permission` |
| Editing a confirmed `sale` order with no reason | refused with 400 `missing_reason` |

## 2. Line quantities

Each goods line computes ordered, received, produced, delivered, and remaining automatically from child documents.

| Quantity | Truth | Rule |
| :--- | :--- | :--- |
| ordered | the line | greater than zero |
| received | `receipt` rows in `receipt_done` | sum |
| produced | last existing work step that reported | sum of good output |
| delivered | `delivery` rows in `delivery_done` | sum, a return row counts negative |
| remaining | `produced` (when `produced > 0`) or `ordered` | minus delivered |

Only `receipt_done` adds received quantity. A `delivery_done` row adds delivered quantity, and one
carrying `is_return` subtracts it. A document in `cancel` adds nothing.

### 2.1 Three independent processes and automatic production-driven settlement

Following ERPNext principles, **Sales**, **Production / Inventory**, and **Payment** are three independent processes that never mutate each other's state directly; they coordinate via readiness conditions:

1. **Before production reports**: While `produced = 0` on a line (or for routes with no work order: `trading`, `single_film_pouch`), the billable and deliverable target quantity is `ordered`, so `amount_to_collect = order_total`.
2. **Automatic settlement from production (`produced > 0`)**: As soon as a work step reports actual good output (`produced`, e.g. `40,400` or `39,500` after `cut` or `laminate`), `produced` becomes the billable and deliverable target for that line (`settlement_qty = produced > 0 ? produced : ordered`). The system automatically recomputes `settlement_total`, `amount_to_collect`, and `order_receivable` (`Còn phải thu = amount_to_collect - order_paid`) without any manual "lock quantity" button.
3. **Accessory step or rework updates**: If a later step (`fit_spout`, `fit_handle`, `fit_tag`) reports a lower good output (e.g. `40,370`), `produced` (the last reported step's good output) updates automatically and `amount_to_collect` recomputes immediately.

## 3. Receipts

Receipts are their own documents. One line may have many receipts.

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `receipt_draft` | Nháp phiếu nhận | Not posted. |
| `receipt_done` | Đã nhập | Posted. Adds received quantity and opens/updates the supplier payable on the received quantity. A correction is a supplier return. |
| `cancel` | Đã hủy | Void. |

Partial receipt is allowed and keeps the line open. Actual received quantity is recorded as delivered by the supplier (including minor roll/film over-delivery variances from the supplier) and billed on the actual received quantity. A correction after posting is a supplier return, never an edit. A posted receipt is never voided: a wrong one is fixed only by a supplier return, and there is no void flow. (Decision `v3-posted-docs-immutable-2026-11-06`.)

The warehouse or accountant drafts a receipt with the counted quantity; an accountant posts it (independent of whether a prepaid payment voucher `PC` has already been entered). A draft adds no stock and opens no payable.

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

Technicians claim and report job cards from the phone (or QLSX / Director from the desktop):

- Any technician on the step (or the workshop manager / Director) may claim, pause, resume, or report good output and end-of-run scrap on a job card. There is no hard machine-slot lock and no separate "complete card held by someone else" flow.
- The waiting queue of a step is FIFO, the newest at the bottom. A `priority` card goes ahead of the waiting cards; only the workshop manager, the accountant and the Director may set that flag.
- Floor helpers do not use the app and are not recorded on the card.
- A partial report does not finish the step. Marking the step done finishes it.
- The workshop manager or Director may correct a wrong report; the correction is logged and the step is never reopened.

**QLSX issues the work order once.** The cards open as previous steps report output; the sales order state does not change.

Scrap is recorded as actual weighed kilograms at the machine; the BOM is 100 % net and carries no scrap factor.

A rework is a new work order linked to the order line with a reason in `note` to issue additional material. It never reopens a finished step.

- Claim notification is Telegram only. One group carries one forum topic per operation step. The Director
  creates the group and the topics in advance and staff only use them. The workshop manager sees the same message.
- The message is one way: the app posts it and the technician taps the link to work in the app. The message carries the step, the document code (`SX` / `DH`) when helpful for floor matching, the customer name, the product name, and the quantity with the step's unit.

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

A delivery is capped by the available finished output on the line:

- on a line with a work order (`in_house`, `combine`, `laminated_roll`, `tui_ngcs`), delivery cannot exceed the good output (`produced`) reported by the workshop
- on a line with no work order (`single_film_pouch`, `trading` without tag), delivery cannot exceed the received quantity (`received`)

Because `settlement_qty` and `amount_to_collect` update automatically from `produced` and Gate 2 requires `order_receivable = 0` before delivery on a `prepaid` order, delivering up to `produced` requires no separate second over-delivery approval step.

The warehouse, Sales, or an accountant drafts a delivery with its photo; Sales or an accountant confirms it. A draft moves no stock.

1. Photo upload. A delivery note whose photo has not finished uploading is not saved. The draft stays open. The photo is capped at 5 MiB. The client retries three times. An interrupted upload does not resume.

A customer return (`Phiếu thu hồi hàng`) reverses a delivered quantity (partial or full). It is a `delivery` carrying `is_return`, `return_against` pointing to the original `delivery_done` record, one of the three return reasons (`wrong_spec`, `damaged`, `print_error`), one photo, and the returned quantity (`<= delivered`). The warehouse or accountant drafts the return and an accountant confirms it. Posting subtracts the returned quantity from `delivered` (and reduces `amount_to_collect` / opens a refund excess `order_paid - amount_to_collect` settled via a `PC` `customer_refund` voucher). Returned goods are waste: they enter no stock group, write no stock movement, and are never resold. A customer return does not require cancelling the sales order.

## 7. Money hooks

Money is not a state. This file only states when a document touches money; `money.md` owns the amounts.

- A confirmed `sale` order opens the receivable (`order_receivable = amount_to_collect - order_paid`) at the order total for both `prepaid` and `postpaid` customers.
- When production reports `produced > 0` on a line, `amount_to_collect` automatically updates to `settlement_total` computed from `produced`.
- **Gate 1 (Before work starts)**: A prepaid order with **nothing received (`order_paid = 0`)** proceeds nowhere: no order purchase, no work order, no print dispatch. Once `order_paid > 0`, the accountant and QLSX check the received deposit on the order and proceed without an extra override button. A `postpaid` order passes Gate 1 automatically.
- **Gate 2 (Before accessory step or delivery)**: Running an accessory step (`fit_spout`, `fit_handle`, `fit_tag`) or confirming a delivery (`delivery_done`) on a `prepaid` order requires `order_receivable = 0` (`Còn phải thu = 0`). A `postpaid` order passes Gate 2 automatically.
- `delivery_done` recognises revenue at the delivered value.
- `receipt_done` opens a supplier payable on the received quantity.

## 8. Cancel

A confirmed order can be cancelled, but not while it still owns live children. The system refuses the
cancel and lists what is still open. Children are cancelled newest first: deliveries, print job lines,
work orders, purchase orders, receipts. The Director authorises the whole action.

Cancelling a child is not paperwork: an open print job must be taken off the line, a running work order
must be stopped and its issued material returned, an unreceived purchase order must be cancelled.

If an order is cancelled after a deposit, the accountant and the Director enter the agreed cancellation charge (if any) and refund the remaining paid amount via a `PC` (`customer_refund`) voucher approved by the Director (or re-allocate it to the amended order).

Cancelling a draft needs no reason and writes no note. Cancelling a confirmed order needs the Director;
any other role is refused, and so is a cancel while live children remain. The refusal lists the open
children newest first: deliveries, print job lines, work orders, purchase orders, receipts. Until those
modules land, the listing carries only noted order-driven purchases and no second source.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Anyone but the Director cancels a confirmed order | refused with 403 `no_permission` |
| The Director cancels a confirmed order with live children | refused with 409 `live_children`, listing the open children newest first |
