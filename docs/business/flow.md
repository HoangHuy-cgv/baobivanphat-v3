# Order Flow Specification (Sales, Production & Delivery)

Defines the domain model, state machines, invariants, and refusal conditions for Sales Orders (`sales_order` — `DH`), Work Orders (`work_order` — `SX`), and Delivery Notes (`delivery_note` — `PX`).

---

## 1. Sales Order (`sales_order` — `DH`)

Root commercial record owning receivable balances, child work orders (`SX`), purchase orders (`PO`), and silk print jobs (`IN`).

### 1.1 State Machine

```
                  ┌───────────────┐
                  │     draft     │
                  └───┬───────┬───┘
       CONFIRM_ORDER  │       │  CANCEL_DRAFT
                      ▼       ▼
              ┌─────────┐   ┌─────────┐
              │  sale   │   │ cancel  │ (Terminal)
              └───┬─────┘   └─────────┘
      CANCEL_SALE │              ▲
                  └──────────────┘
```

| State (`state`) | UI Label | Semantic Meaning |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Quotation. Items may lack price; design files may be unattached. |
| `sale` | Đã chốt | Commercial contract confirmed. Receivable ledger opens. |
| `cancel` | Đã hủy | Terminal state. Record cannot be revived or edited. `DH` code never reused. |

**State Transition Matrix**:

| From | Action / Event | To | Required Preconditions |
| :--- | :--- | :--- | :--- |
| `draft` | `CONFIRM_ORDER` | `sale` | Passes all Confirm Gate checks. |
| `draft` | `CANCEL_DRAFT` | `cancel` | Manually cancelled by creator, Sales, Accountant, or Director. |
| `sale` | `CANCEL_SALE` | `cancel` | Director authority only; refused if any child document exists. |

*All other state transitions are structurally illegal.*

### 1.2 Confirm Gate (Validation Invariants)

Transitioning `draft -> sale` MUST pass all the following checks in order:

1. **Active Customer**: Partner holds role `customer` and `status === 'active'` (`400 invalid_customer`).
2. **Non-Empty**: Order contains $\ge 1$ item line (`400 empty_order`).
3. **Priced Lines**: Every line has `unit_price > 0` (`400 line_missing_price`).
4. **Saleable Product & Mandatory BOM**:
   * Product `status === 'active'`.
   * Products requiring manufacturing or accessories (`in_house`, `laminated_roll`, `tui_ngcs`, `combine`, or `trading` with `tag`) MUST have a valid BOM (`400 product_not_saleable`).
   * Finished-goods trading items without factory steps (`single_film_pouch`, `trading` without tag) do NOT require a BOM.
5. **Brand on Stocked Goods**: Lines of `tui_ngcs` or `single_film_pouch` MUST specify `brand` (`400 missing_brand`).
6. **Consistent Route**: Lines of `laminated_pouch` must specify `route`, and all lines across the order must share the same `route` (`400 missing_route` or `400 mixed_route`).
7. **Design File**:
   * Orders with `new_print` or `reprint_edit` MUST attach `design_file_key` on line (`400 missing_design_file`).
   * Orders with `reprint`: Inherits `design_file_key` from the most recent completed order of that product. If no historical file exists: refused with `409 reprint_lock_unresolved`.

### 1.3 Order Modification Rules

1. **In `draft`**: Sales, Workshop Manager, Accountant, and Director may edit lines and pricing freely.
2. **In `sale` (Before Child Documents Exist)**: Director, Workshop Manager, or Accountant may edit order fields and line quantities directly. Each modification writes a reason into `change_log`.
3. **In `sale` (After Child Documents Exist)**: All child-locked lines and core fields are immutable (`400 line_locked_by_child`). To change, Director cancels active child documents newest-first, then cancels the order.

### 1.4 Mathematical Invariants & Prepaid Gates

* **Settled Quantity (`settled_qty`)**: Automatically recomputed from factory floor output:
  $$\text{settled\_qty} = \begin{cases} \text{produced\_qty} & \text{if } \text{produced\_qty} > 0 \\ \text{ordered\_qty} & \text{otherwise} \end{cases}$$
* **Amount to Collect (`amount_to_collect`)**:
  $$\text{amount\_to_collect} = \sum (\text{settled\_qty} \times \text{unit\_price}) + \text{tool\_cost} + \text{VAT}$$
* **Open Receivable (`order_receivable`)**:
  $$\text{order\_receivable} = \max(0, \text{amount\_to_collect} - \text{order\_paid})$$

**Two Prepaid Gates**:
1. **Gate 1 (PO Creation / Work Order Issue / Silk Dispatch)**:
   * `prepaid` Customer: Requires $\text{order\_paid} \ge 50\% \times \text{pouch\_value}$.
   * **Cylinder Prepayment Invariant**: If order includes a new rotogravure cylinder (`print_tool`), **100% of cylinder cost MUST be paid** before cylinder procurement can be triggered (`400 print_tool_unpaid`).
   * `postpaid` Customer: Bypasses Gate 1 unconditionally.
2. **Gate 2 (Delivery PX Confirmation / Final Accessories Step)**:
   * `prepaid` Customer: Requires $\text{order\_receivable} == 0$ (`400 gate2_receivable_unpaid`).
   * `postpaid` Customer: Bypasses Gate 2 unconditionally.

### 1.5 Computed Completion Flags

* `full = true`: When $\sum \text{delivered\_qty} \ge \text{settled\_qty}$.
* `completed = true`: When `full === true` **AND** `order_receivable === 0`.

---

## 2. Work Order (`work_order` — `SX`)

Represents workshop processing for one sales order line or stock replenishment run.

### 2.1 Origins

* `sales`: Driven by a `sales_order_line_id`. Gate 1 passed -> Dispatches machine steps -> Delivers output to customer.
* `stock`: Driven by stock replenishment (exclusive to `tui_ngcs`). Plain film laminated and cut into blank pouches stored in warehouse.

### 2.2 State Machine

| State (`state`) | Semantic Meaning |
| :--- | :--- |
| `draft` | Created by Workshop Manager; BOM quantities assigned. |
| `confirmed` | Approved; materials ready for stock issuance. |
| `in_progress` | Machine operator claimed job card; machine actively running. |
| `completed` | Actual good output (`produced_qty`) reported and verified. |
| `cancel` | Cancelled before material issuance. |

---

## 3. Delivery Note (`delivery_note` — `PX`)

Deducts finished stock from warehouse and delivers goods to the customer.

### 3.1 State Machine

| State (`state`) | Semantic Meaning |
| :--- | :--- |
| `draft` | Warehouse drafts delivery with line items and quantities. |
| `posted` | Goods leave factory; requires delivery proof photo. Deducts stock ledger and updates delivered quantity on order. |
| `cancel` | Cancelled before physical departure; reverses stock deduction. |

### 3.2 Returns Handling (`is_return = true`)

* Defective or rejected goods are returned via a delivery note with `is_return = true` pointing to `return_against`.
* Re-enters warehouse stock, reduces delivered count on sales order, and decreases customer receivable without cancelling the original sales order.

---

## 4. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `invalid_customer` | Partner not found, lacks customer role, or inactive. |
| `400` | `empty_order` | Order contains zero item lines. |
| `400` | `line_missing_price` | An order line has null or non-positive unit price. |
| `400` | `product_not_saleable` | Manufactured product line lacks an active BOM. |
| `400` | `missing_brand` | `tui_ngcs` or `single_film_pouch` line lacks brand attribute. |
| `400` | `missing_route` / `mixed_route` | Laminated pouch lacks route, or order mixes different routes. |
| `400` | `missing_design_file` | New print order confirmed without an attached design file. |
| `409` | `reprint_lock_unresolved` | Reprint order lacks design file and historical order holds none. |
| `400` | `print_tool_unpaid` | Gate 1 triggered without 100% cylinder prepayment. |
| `400` | `gate1_prepaid_unpaid` | Gate 1 triggered without 50% pouch deposit on prepaid account. |
| `400` | `gate2_receivable_unpaid` | Gate 2 triggered while receivable remains on prepaid account. |
| `400` | `line_locked_by_child` | Attempting to edit line after PO, SX, or silk job has started. |
