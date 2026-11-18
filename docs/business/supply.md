# Supply specification (procurement, inventory, silk subcontracting & production)

Defines the supply chain domain model, purchase orders (`purchase_order`: `PO`), physical receipts (`receipt`: `PN`), single stock ledger (`stock_ledger_entry`), silk screen subcontracting (`print_job`: `IN`), and workshop production math.

---

## 1. Procurement (`purchase_order`: `PO`) & receiving (`receipt`: `PN`)

### 1.1 Purchase orders (`purchase_order`: `PO`)

Accountant or Director creates purchase orders (`PO-YYMM-NNN`). Origins:
1. `order`: Sourced against a confirmed sales order (`sales_order_id`, `sales_order_line_id`). Enforces `Gate 1` and `missing_route`; pre-fills suggested quantities from BOM (+ 2% waste) strictly on `printed_film` (`in_house` / `laminated_roll`) and exact ordered qty on `pouch`. Accountant may adjust quantities to match supplier roll increments or MOQ.
2. `stock`: Sourced for shared factory inventory (`plain_film` base rolls, resin pellets, spouts, handles, packaging). No Gate 1 check.

**Computed Status**: `ordered`, `partial_receipt`, `received`, `cancel`. Cancelling a `PO` is blocked while any `receipt_done` `PN` exists until `Phiếu trả hàng` (`is_return`) reverses the received qty.

### 1.2 Physical receipts (`receipt`: `PN`)

Warehouse drafts counts on phone (`/floor/inventory`); Accountant or Director verifies and posts on Desktop (`/inventory`):
* **Draft then Post Workflow**: `warehouse` saves strictly `receipt_draft` (`Nháp phiếu nhận`) or `Phiếu trả hàng` draft (`receipt_draft` with `is_return = true`, `Lý do trả`, and a photo of the signed slip at the size limit in [flow.md](flow.md) §4.1). Strictly `accountant` or `director` posts `receipt_draft -> receipt_done` (`Nhập kho` / return posting) to the stock ledger without a prepaid `PC` gate; `receipt_done` is immutable and only `receipt_draft` can cancel.
* **Supplier Variance Acceptance**: Minor roll/film delivery overages delivered by suppliers are accepted as received and billed on actual received quantity.
* **Supplier Returns (`is_return = true`: `Phiếu trả hàng`).**
  * Goods rejected after `receipt_done` are returned via `Phiếu trả hàng` pointing to `return_against`.
  * Deducts warehouse stock and reduces open supplier payables. Excess return credits offset future payables or are refunded in cash as a `PT` `receive` voucher with category `supplier_refund` (`NCC hoàn tiền`), the supplier named as partner and no allocation ([money.md §1.4](money.md) owns the registry).

---

## 2. Warehouse inventory (`stock_ledger_entry`)

Factory operates a **single unified inventory ledger** (`stock_ledger_entry`):
* References either `material_id` (raw film, chemicals, accessories, packaging, scrap) or `product_id` (semi-finished pouches, finished pouches).
* Finished converting output from `SX` (`laminate` on `laminated_roll`, terminal `cut` on `laminated_pouch` `in_house` or `tui_ngcs` `stock` run) posts positive `product_id` stock via `production_in` (`Nhập từ sản xuất`). Accessory-only `SX` (`combine`, `trading` with tag, `tui_ngcs` `sales`) never increments `product_id` stock (`combine` already enters via `PN` `receipt`).
* Quantity precision follows the unit table in [glossary.md §3](glossary.md): whole `piece` multiples, decimals on `meter` and `kg`.
* **Non-Negative Balance Invariant**:
  $$\text{Current Balance} \ge 0$$
  Any transaction resulting in negative stock is refused (`400 negative_stock`).

### Stock count

A count runs when the shop wants one, never on a schedule (`v3-stock-count-is-optional-2026-11-16`). Nothing asks for a count, blocks a day, or refuses a document for want of one.

* `warehouse` records counted quantities on `/floor/inventory` as `count_draft`, which moves no stock. `accountant` and `director` never record a count.
* `accountant` or `director` approves on `/inventory`. Approval posts one signed `adjustment` row per line carrying the ledger balance, the counted balance, the signed difference, the approver, and a note.
* Either one approves and `warehouse` never does. A difference never posts itself, and a movement that would leave a negative balance is still refused (`400 negative_stock`).

### Factory scrap (`scrap`)
* Machine edge trims and damaged pouches are weighed and stocked as `scrap` in kilograms.
* When sold: Accountant posts a stock adjustment (`adjustment`) clearing scrap balance, paired with a `PT` (`scrap_sale`) cash voucher.

---

## 3. Subcontracted silk screen printing (`print_job`: `IN`)

Cơ sở in Thanh Tùng is the **sole** external silk screen supplier for `single_film_pouch` and `tui_ngcs`. Executed strictly on Desktop (`/inventory`) by `accountant` and `director` (`warehouse` and `workshop_manager` have zero `IN` access). For shared `tui_ngcs` inventory, dispatching `sent_qty` checks available free stock minus open `sent` `IN` jobs and ready-to-deliver orders.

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
