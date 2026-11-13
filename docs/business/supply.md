# Supply specification (procurement, inventory, silk subcontracting & production)

Defines the supply chain domain model, purchase orders (`purchase_order`: `PO`), physical receipts (`receipt`: `PN`), single stock ledger (`stock_ledger_entry`), silk screen subcontracting (`print_job`: `IN`), and workshop production math.

---

## 1. Procurement (`purchase_order`: `PO`) & receiving (`receipt`: `PN`)

### 1.1 Purchase orders (`purchase_order`: `PO`)

Accountant or Director creates purchase orders (`PO-YYMM-NNN`). There is no approval step: the accountant creates the order and the director reads the ledger. Origins:
1. `order`: Sourced against a confirmed sales order (`sales_order_id`, `sales_order_line_id`). Enforces `Gate 1` and `missing_route`; pre-fills suggested quantities from BOM (+ 2% waste) strictly on `printed_film` (`in_house` / `laminated_roll`) and exact ordered qty on `pouch`. Accountant may adjust quantities to match supplier roll increments or MOQ.
2. `stock`: Sourced for shared factory inventory (`plain_film` base rolls, resin pellets, spouts, handles, packaging). No Gate 1 check.

**Computed Status**: `ordered`, `partial_receipt`, `received`, `closed`, `cancel`. A supplier may deliver across several receipts, so `partial_receipt` is a normal working state. The accountant may **close** a PO with an unreceived balance: the received quantities stay, the open balance is cancelled, and nothing further can be received against it. Cancelling a `PO` is blocked while any `receipt_done` `PN` exists until `Phiếu trả hàng` (`is_return`) reverses the received qty.

### 1.2 Physical receipts (`receipt`: `PN`)

* **A purchase order comes first.** No receipt is posted without an open `PO` for that supplier and item.

* **Purchases always pass through stock.** Goods bought for one order still post a receipt (`PN`) and are then issued to that order, so the ledger shows the goods arrive and leave and the order carries its own cost. No purchase path skips the ledger.

The accountant records the count on Desktop (`/inventory`); the warehouse crew only counts, carries and receives the goods and holds no login. Director verifies and posts:
* **Draft then Post Workflow**: the `accountant` saves strictly `receipt_draft` (`Nháp phiếu nhận`) or `Phiếu trả hàng` draft (`receipt_draft` with `is_return = true`, `Lý do trả`, and `<= 5 MiB` photo). Strictly `accountant` or `director` posts `receipt_draft -> receipt_done` (`Nhập kho` / return posting) to the stock ledger without a prepaid `PC` gate; `receipt_done` is immutable and only `receipt_draft` can cancel.
* **Supplier Variance Acceptance**: Minor roll/film delivery overages delivered by suppliers are accepted as received and billed on actual received quantity.
* **Supplier Returns (`is_return = true`: `Phiếu trả hàng`).**
  * Goods rejected after `receipt_done` are returned via `Phiếu trả hàng` pointing to `return_against`.
  * Deducts warehouse stock and reduces open supplier payables. Excess return credits offset future payables or are refunded via `PT` cash vouchers.

---

## 2. Warehouse inventory (`stock_ledger_entry`)

Factory operates a **single unified inventory ledger** (`stock_ledger_entry`):
* References either `material_id` (raw film, chemicals, accessories, packaging, scrap) or `product_id` (semi-finished pouches, finished pouches).
* Finished converting output from `SX` (`laminate` on `laminated_roll`, terminal `cut` on `laminated_pouch` `in_house` or `tui_ngcs` `stock` run) posts positive `product_id` stock via `production_in` (`Nhập từ sản xuất`). Accessory-only `SX` (`combine`, `trading` with tag, `tui_ngcs` `sales`) never increments `product_id` stock (`combine` already enters via `PN` `receipt`).
* Quantity precision follows `quantity_micros` (`1_000_000` scale, up to 6 decimals): integer multiples only for `piece` lines (`PX`, `tui_ngcs`, `laminated_pouch` finished goods & `cut`/accessory cards); positive decimals allowed for `meter` (`printed_film` `PO`/`PN`, `laminated_roll`, `laminate` cards) and `kg` (`single_film_pouch`, `scrap`).
* **No minimum stock level and no reorder alert.** The stock ledger is the only signal; the accountant decides when to buy. Nothing suggests or creates a purchase automatically.

* **Non-Negative Balance Invariant**:
  $$\text{Current Balance} \ge 0$$
  Any transaction resulting in negative stock is refused (`400 negative_stock`).

### Stocktake (`adjustment`)

* The factory counts at least monthly; a weekly count is allowed for a material that moves fast.
* Each count posts an adjustment voucher (`adjustment`) for the difference, with a written reason (hao hụt, cân sai, mất), and the balance moves to the counted quantity.
* A count never deletes or rewrites an earlier movement; the difference is a new ledger line.

### Factory scrap (`scrap`)
* Machine edge trims and damaged pouches are weighed and stocked as `scrap` in kilograms.
* When sold: Accountant posts a stock adjustment (`adjustment`) clearing scrap balance, paired with a `PT` (`scrap_sale`) cash voucher.

---

## 3. Subcontracted silk screen printing (`print_job`: `IN`)

Cơ sở in Thanh Tùng is the **sole** external silk screen supplier for `single_film_pouch` and `tui_ngcs`. Executed strictly on Desktop (`/inventory`) by `accountant` and `director` (`workshop_manager` has zero `IN` access). For shared `tui_ngcs` inventory, dispatching `sent_qty` checks available free stock minus open `sent` `IN` jobs and ready-to-deliver orders.

### 3.1 Lifecycle & state machine

Tracked directly on child lines (`sent_qty`, `returned_qty`, `damaged_qty`, matching each order line's UOM: integer `piece` for `tui_ngcs`, decimals allowed in `kg` for `single_film_pouch`):

```
                   ┌──────────────┐   CANCEL    ┌──────────────┐
                   │  job_draft   ├────────────>│    cancel    │
                   └──────┬───────┘             └──────────────┘
                          │ DISPATCH (sent_qty; checks sale, Gate 1 & available stock)
                          ▼                            ▲
                   ┌──────────────┐   CANCEL (0 ret/dmg)
                   │     sent     ├────────────────────┘
                   └──────┬───────┘
                          │ PARTIAL RETURN (returned + damaged <= sent_qty)
                          ▼
                   ┌──────────────┐
                   │   partial    │
                   └──────┬───────┘
                          │ RETURN COMPLETE (returned_qty + damaged_qty == sent_qty)
                          ▼
                   ┌──────────────┐
                   │    closed    │
                   └──────────────┘
```

### 3.2 Economic & operational invariants

1. **Payable Balance**:
   $$\text{Payable} = \text{returned\_qty} \times \text{unit\_price}$$
   *(Ex-VAT; payable opens strictly on acceptable output returned to factory).*
2. **Defective Pouches (`damaged_qty`)**:
   * Recorded as factory manufacturing write-off (`print_writeoff`) in the stock ledger.
   * Thanh Tung is not back-charged for raw pouch costs.
3. **Delivery Lock & Finished Output**:
   * Delivery note (`PX`) is refused while any silk print job line for that sales order remains unreturned ($\text{sent\_qty} - \text{returned\_qty} - \text{damaged\_qty} > 0$), AND `Chờ giao` requires actual good output returned (`in_returned_good_qty > delivered_qty`) so delivery never bypasses an unstarted `IN` job.

---

## 4. Production mathematics & invariants

### 4.1 Web slitting & lanes (`lanes`)
$$\text{lanes} = \left\lfloor \frac{\text{web\_width\_mm}}{\text{finished\_width\_mm}} \right\rfloor \ge 1$$
*Accommodates a 10–20 mm parent-roll edge trim margin. Refuses only when $\text{web\_width} < \text{finished\_width}$. For `laminated_roll`, slitting happens inside the single `laminate` step (recording parent `web_width_mm` and customer `finished_width_mm`); no separate slitting step exists.*

### 4.2 Theoretical bag output & waste formula
* **Theoretical Yield**:
  $$\text{theoretical\_bags} = \frac{\text{finished\_meter} \times 1000}{\text{cut\_pitch\_mm}}$$
* **Production Waste**:
  $$\text{waste\_bags} = \text{theoretical\_bags} - \text{good\_bags}$$
* **Waste Allowance**: 2% across the total work order. Exceeding 2% flags a warning (`waste_warning`) but does not block recording actual machine output.

---

## 5. Refusal cases summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `negative_stock` | Movement would drive stock balance below zero. |
| `400` | `silk_job_pending` | Attempting to deliver goods while silk print job is outstanding. |
| `400` | `invalid_lanes` | Input web width is narrower than finished web width. |
| `400` | `invalid_return_qty` | Returned quantity exceeds original receipt, delivered, or sent allowance. |
| `400` | `insufficient_raw_material` | Material issue attempted with insufficient stock. |
| `400` | `po_has_posted_receipts` | Attempting to cancel `PO` while `receipt_done` `PN` exists. |
| `400` | `print_job_has_returns` | Attempting to cancel `sent` `IN` after returns or write-offs were recorded. |
