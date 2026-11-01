# Order flow

This file is the architecture of the two flows. State and quantity follow the ERPNext shape. The app
runs neither ERPNext nor Odoo.

Two records. The sales order, which is the root. The work order, which is one line and one batch.
Neither record stores "the order is at step N".

Vocabulary is owned by `glossary.md`. Pouch construction is owned by `pouch-matrix.md`.

## 1. Sales order

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Same record, not yet an order. The product code does not exist yet. A line may have no unit price. |
| `sale` | Đã chốt | The customer agreed, or the product was already in the catalog with a price. The product code exists. The receivable opens. |
| `cancel` | Đã hủy | Terminal. |

There is no `editing`, `waiting_price`, or `priced` state. A missing price is a goods line with no unit price.
Sending the draft records `sent_at`; it is not a state. A rejection is a note on the draft, not a state.
Sales may close a rejected or wrong draft directly (`draft` → `cancel`) with a reason note: high price,
customer rejected, or error.

A draft with no deposit and no unit price on any goods line is hidden 15 days after the last goods line
was priced. History stays. A `DH` code is never reused.

`full` is not stored. It is computed when delivered quantity reaches or exceeds the locked quantity,
or the ordered quantity when no lock exists. The receivable may still be open when `full` is true.

A catalog product that already has a price is created as `sale`. A product that is not in the catalog
is created as `draft`, and its product code `SP-#####` is created when the record becomes `sale`.

### 1.1 Record lock

The first order-driven purchase order locks the record for Sales. It is the only lock on the sales record.

- After the lock, Admin, Director, and the workshop manager may still edit the record, with a reason. The three roles are equal for this.
- Admin can do everything. Between the Director and the workshop manager, the Director's one extra power is approving a cash refund.
- The accountant may no longer edit a sales record once that purchase order exists.
- Sales fills the draft and stops editing once it is sent for a price.
- Every intentional human edit stores actor, field, before, after, time, and reason. Automatic activity is not stored.

A line on an open print job cannot be edited or cancelled. Removing the line from the job lifts that
block. The purchase-order lock still applies to Sales. `tui_ngcs` has no order-driven purchase order, so
its print job is its only lock. `single_film_pouch` is usually already locked by its purchase order.

## 2. Line quantities

Each goods line stores ordered, received, produced, delivered, locked, and remaining.

| Quantity | Truth | Rule |
| :--- | :--- | :--- |
| ordered | the line | greater than zero |
| received | `receipt` rows in `receipt_done` | sum |
| produced | last existing work step that reported | sum of good output |
| delivered | `delivery` rows in `delivery_done` | sum |
| locked | the accountant's quantity lock | one per line, no override |
| remaining | locked, or ordered when no lock | minus delivered |

Only `receipt_done` adds received quantity. Only `delivery_done` adds delivered quantity. A document in
`cancel` adds nothing.

### 2.1 Quantity lock

The accountant records the quantity lock. It fixes the commercial quantity, and the amount to collect
changes from `order_total` to `settlement_total`. The sales record does not change state.

| Group and route | `settlement_qty` |
| :--- | :--- |
| `laminated_pouch` `in_house` | sum of cut output |
| `laminated_roll` | sum of slit meters |
| `laminated_pouch` `combine` | booked quantity |
| `laminated_pouch` `trading` | booked quantity |
| `tui_ngcs` | booked quantity |
| `single_film_pouch` | booked quantity |

The lock is recorded before spout when the line has a spout, and before delivery of that batch when it
does not.

## 3. Receipts

Receipts are their own documents. One line may have many receipts.

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `receipt_draft` | Nháp phiếu nhận | Not posted. |
| `receipt_done` | Đã nhập | Posted. Adds received quantity. A correction is a supplier return. |
| `cancel` | Đã hủy | Void. |

Partial receipt is allowed and keeps the line open. Over-receipt is blocked. A correction after posting
is a supplier return, never an edit.

A partial receipt can make a batch ready. QLSX may create a work order for that batch; the open
remainder stays on the purchase order. Receiving never creates a work order by itself.

## 4. Work orders

A work order covers one order line and one material receipt batch. Several receipts of one line mean
several work orders. Several lines mean several work orders. They share one skip set.

### 4.1 Two origins

| Origin | Belongs to | Output |
| :--- | :--- | :--- |
| `sales` | one `sales_order_line` and one receipt batch | the customer |
| `stock` | a warehouse shortage report, no sales order | `stock_balance` |

A `stock` work order exists for a stocked bulk product (`tui_ngcs`) that the company builds ahead of
demand. It never carries accessory steps. [glossary.md §4](glossary.md#4-work-order-origins) owns the full definition.

### 4.2 States

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Nháp lệnh | QLSX created it. The skip set is stored and is not reopened. |
| `waiting_materials` | Chờ vật tư | Material is partially reserved or unreserved. Raises a purchase suggestion. Stock cannot go negative. |
| `ready` | Sẵn sàng | All required BOM material is fully reserved. Ready to run. |
| `in_progress` | Đang làm | Running on the floor. On-hand stock is deducted and reservation cleared. |
| `done` | Xong | The last work step that exists on this order is finished. |
| `cancel` | Đã hủy | Void. Releases any active reservation. |

### 4.3 Steps

Work steps are `laminate`, `slit`, `cut`, `fit_spout`, `fit_handle`, `fit_tag`. The group, the route,
and the line spec decide which steps exist. The skip set is frozen at creation and is not reopened.
A missing step found later is a new work order.

A step may run only up to the quantity the previous step reported. Cut may use laminated meters before
laminate finishes. Spout may use cut pieces before cut finishes.

```
theoretical_bags = slit_meter * 1000 / cut_pitch_mm * lanes
waste            = theoretical_bags - good_bags
```

The worker enters good output only. The system computes waste. Output greater than input is blocked.

### 4.4 Execution

The worker reports output on the current job card. A partial report does not finish the step. Marking
the step done finishes it. The sales order state does not change.

Intermediate semi-finished goods between machines are tracked as WIP under `BTP-[MO]-[step]`. Scrap is
recorded as actual quantity by the worker at the machine; the BOM is 100 % net and carries no scrap
factor.

A rework is a new work order with a reason. It never reopens a finished step.

### 4.5 Kanban

Columns are the work steps that were not skipped. One card is one job card of one work order. The card
shows the line, the batch target, and the quantity ready. It never shows money. Dragging a card does not
change quantity.

## 5. Print jobs

Silk screen is a print job, not a work step and not a purchase order. Rotogravure and offset sit inside
the purchase. [supply.md §5](supply.md#5-procurement) owns shape, dispatch, return, write-off, and payable.

## 6. Deliveries

Deliveries are their own documents. One line may have many deliveries.

| Stored state | Label | Meaning |
| :--- | :--- | :--- |
| `delivery_draft` | Nháp phiếu giao | Not handed over. |
| `delivery_done` | Đã giao | Handed over. Needs at least one proof photo. Adds delivered quantity. |
| `cancel` | Đã hủy | Void. |

Delivery may exceed the ordered quantity: packaging has physical tolerances and the excess is settled
through the quantity lock. There is no percentage ceiling. Two caps apply:

- where workers reported a quantity, delivery cannot exceed produced
- `trading` and `single_film_pouch` have no work order, so delivery cannot exceed received

A delivery that exceeds the locked or ordered quantity needs the accountant's confirmation before it is
posted. The confirmation is logged. In practice the overrun runs to about 20 % on a cut line; the system
enforces no percentage and the accountant decides each case.

## 7. Money hooks

Money is not a state. This file only states when a document touches money; `money.md` owns the amounts.

- `sale` opens the receivable at the order total.
- The quantity lock switches the amount to collect from order total to settlement total.
- A prepaid order blocks a new `sales` work order until allocated money reaches half the order total.
- `delivery_done` recognises revenue at the delivered value.
- A short delivery after the lock creates a refund.
- `receipt_done` opens a supplier payable on the received quantity.

## 8. Cancel

A confirmed order may be cancelled at any point with Director or Admin approval, including after
production has started. Below, a cancellation before any work is that same action with nothing to claim.

If an order is cancelled while work is in progress, all downstream steps stop immediately. Material and
conversion cost already incurred for completed WIP, plus cylinder charges, are claimed against the
customer deposit. Any allocated money above that total returns to the wallet. The accountant may pay the
remainder out with a payment voucher.
