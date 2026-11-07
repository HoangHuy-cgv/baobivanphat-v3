# Supply Specification (Procurement, Inventory, Silk Subcontracting & Production)

Defines the supply chain domain model, purchase orders (`purchase_order` — `PO`), physical receipts (`receipt` — `PN`), single stock ledger (`stock_ledger_entry`), silk screen subcontracting (`print_job` — `IN`), and workshop production math.

---

## 1. Procurement (`purchase_order` — `PO`) & Receiving (`receipt` — `PN`)

### 1.1 Purchase Orders (`purchase_order` — `PO`)

Accountant creates purchase orders (`PO-YYMM-NNN`). Origins:
1. `order`: Sourced against a confirmed sales order (`sales_order_id`, `sales_order_line_id`). The system pre-fills suggested quantities from BOM (+ 2% waste). Accountant may adjust quantities to match supplier roll increments or MOQ.
2. `stock`: Sourced for shared factory inventory (`plain_film` base rolls, resin pellets, spouts, handles, packaging).

**Computed Status**: `ordered`, `partial_receipt`, `received`, `cancel`.

### 1.2 Physical Receipts (`receipt` — `PN`)

Warehouse records physical goods arrival:
* **Immediate Posting**: Receipt posts immediately to the stock ledger (`stock_ledger_entry`) upon arrival without blocking on payment vouchers.
* **Supplier Variance Acceptance**: Minor roll/film delivery overages delivered by suppliers are recorded as received and billed on actual received quantity.
* **Supplier Returns (`is_return = true`)**:
  * Goods rejected after receipt are returned via a receipt with `is_return = true` pointing to `return_against`.
  * Deducts warehouse stock and reduces open supplier payables. Excess return credits offset future payables or are refunded via `PT` cash vouchers.

---

## 2. Warehouse Inventory (`stock_ledger_entry`)

Factory operates a **single unified inventory ledger** (`stock_ledger_entry`):
* References either `material_id` (raw film, chemicals, accessories, packaging, scrap) or `product_id` (semi-finished pouches, finished pouches).
* **Non-Negative Balance Invariant**:
  $$\text{Current Balance} \ge 0$$
  Any transaction resulting in negative stock is refused (`400 negative_stock`).

### Factory Scrap (`scrap`)
* Machine edge trims and damaged pouches are weighed and stocked as `scrap` in kilograms.
* When sold: Accountant posts a stock adjustment (`adjustment`) clearing scrap balance, paired with a `PT` (`scrap_sale`) cash voucher.

---

## 3. Subcontracted Silk Screen Subcontracting (`print_job` — `IN`)

Cơ sở in Thanh Tùng is the **sole** external silk screen supplier for `single_film_pouch` and `tui_ngcs`.

### 3.1 Lifecycle & State Machine

Tracked directly on child lines (`sent_qty`, `returned_qty`, `damaged_qty`):

```
                   ┌──────────────┐
                   │  job_draft   │
                   └──────┬───────┘
                          │ DISPATCH (sent_qty)
                          ▼
                   ┌──────────────┐
                   │     sent     │
                   └──────┬───────┘
                          │ PARTIAL RETURN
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

### 3.2 Economic & Operational Invariants

1. **Payable Balance**:
   $$\text{Payable} = \text{returned\_qty} \times \text{unit\_price} + \text{VAT}$$
   *(Payable opens strictly on acceptable pouches returned to factory).*
2. **Defective Pouches (`damaged_qty`)**:
   * Recorded as factory manufacturing write-off (`damaged_writeoff`) in the stock ledger.
   * Thanh Tung is not back-charged for raw pouch costs.
3. **Delivery Lock**:
   * Delivery note (`PX`) is refused if any silk print job line for that sales order remains unreturned:
     $$\text{sent\_qty} - \text{returned\_qty} - \text{damaged\_qty} > 0 \implies \text{Refuse PX}$$

---

## 4. Production Mathematics & Invariants

### 4.1 Web Slitting & Lanes (`lanes`)
$$\text{lanes} = \left\lfloor \frac{\text{web\_width\_mm}}{\text{finished\_width\_mm}} \right\rfloor \ge 1$$
*Accommodates a 10–20 mm parent-roll edge trim margin. Refuses only when $\text{web\_width} < \text{finished\_width}$.*

### 4.2 Theoretical Bag Output & Waste Formula
* **Theoretical Yield**:
  $$\text{theoretical\_bags} = \frac{\text{finished\_meter} \times 1000}{\text{cut\_pitch\_mm}}$$
* **Production Waste**:
  $$\text{waste\_bags} = \text{theoretical\_bags} - \text{good\_bags}$$
* **Waste Allowance**: 2% across the total work order. Exceeding 2% flags a warning (`waste_warning`) but does not block recording actual machine output.

---

## 5. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `negative_stock` | Movement would drive stock balance below zero. |
| `400` | `silk_job_pending` | Attempting to deliver goods while silk print job is outstanding. |
| `400` | `invalid_lanes` | Input web width is narrower than finished web width. |
| `400` | `invalid_return_qty` | Returned quantity exceeds original receipt quantity. |
| `400` | `insufficient_raw_material` | Material issue attempted with insufficient stock. |
