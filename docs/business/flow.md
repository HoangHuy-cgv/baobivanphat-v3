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
| `draft` | `CANCEL_DRAFT` | `cancel` | Cancelled by creator, `sales`, `accountant`, or `director`. |
| `sale` | `CANCEL_SALE` | `cancel` | `director` authority only; refused with `409 live_children` listing live child documents newest-first (`PO`, `PN`, `IN`, `SX`, `PX`). |

*All other state transitions are structurally illegal.*

### 1.2 Confirm Gate & Route Selection Invariants

Transitioning `draft -> sale` (`CONFIRM_ORDER`) MUST pass all the following checks in order:

1. **Active Customer**: Partner holds role `customer` and `status === 'active'` (`400 invalid_customer`).
2. **Non-Empty**: Order contains $\ge 1$ item line (`400 empty_order`).
3. **Priced Lines**: Every line has `unit_price > 0` (`400 line_missing_price`). For `tui_ngcs`, `sales` may set `Đơn giá >= selling_price` (`400 invalid_unit_price` below list price).
4. **Single Print Type**: All lines in one order must share the same `print_type` (`400 mixed_print_type`).
5. **Saleable Product & Fixed-Group BOM**:
   * Product `status === 'active'`.
   * Fixed-route groups requiring manufacturing/accessories (`laminated_roll`, `tui_ngcs`) MUST have a valid BOM (`400 product_not_saleable`). `single_film_pouch` does not require a BOM.
   * For `laminated_pouch`, `route` stays unset (`null`) at `Chốt đơn` so BOM validation defers until QLSX/`director` picks `Tuyến` after `Gate 1`; selecting `in_house`, `combine`, or `trading` with `tag` enforces active BOM (`400 product_not_saleable`) in `POST /api/sales/orders/:id/route`.
6. **Brand on Stocked Goods**: Lines of `tui_ngcs` or `single_film_pouch` MUST specify `brand` (`400 missing_brand`).
7. **Consistent Group/Route**: Orders may not mix incompatible product groups (`400 mixed_route`); unrouted `laminated_pouch` (`route: null`) passes `Chốt đơn`, and `Tuyến` (`missing_route`) becomes mandatory after `Gate 1` before creating `PO` or `SX`.
8. **Design File**:
   * Orders with `new_print` or `reprint_edit` MUST carry `design_file_key` (`400 missing_design_file`).
   * Orders with `reprint`: Inherits `design_file_key` from the most recent completed order of that product before validation; missing history refuses with `409 reprint_lock_unresolved`.

### 1.3 Order Modification Rules

1. **In `draft`**: `sales` (own book), `accountant`, and `director` edit lines and permitted prices (`workshop_manager` cannot create/edit/cancel commercial orders).
2. **In `sale` (Before Child Documents Exist)**: Only `director` and `accountant` may edit commercial order fields and line quantities directly (`workshop_manager` only sets/switches `Tuyến` via `/route` before `PO`/`SX`). Refuses edits dropping `amount_to_collect < order_paid`. Each edit writes `reason` into `change_log`.
3. **In `sale` (After Child Documents Exist)**: All child-locked lines and core fields are immutable (`400 line_locked_by_child`). To change, Director cancels active child documents newest-first, then cancels the order.

### 1.4 Mathematical Invariants & Prepaid Gates

* **Settled Quantity (`settled_qty`)**: Automatically recomputed from factory floor output:
  $$\text{settled\_qty} = \begin{cases} \text{produced\_qty} & \text{if } \text{produced\_qty} > 0 \\ \text{ordered\_qty} & \text{otherwise} \end{cases}$$
* **Amount to Collect (`amount_to_collect`)**:
  $$\text{amount\_to_collect} = \sum (\text{settled\_qty} \times \text{unit\_price}) + \text{tool\_cost} + \text{VAT}$$
* **Open Receivable (`order_receivable`) & Overpayment (`Cần hoàn khách`)**:
  $$\text{order\_receivable} = \max(0, \text{amount\_to_collect} - \text{order\_paid})$$
  When short production or customer return leaves `order_paid > amount_to_collect`, `order_receivable` is `0` while excess payment surfaces explicitly as `Cần hoàn khách` (refunded via `PC` `customer_refund` approved strictly by `director`, or settled via `PT` cancel/re-allocation by `accountant`/`director`).

**Two Prepaid Gates**:
1. **Gate 1 (Route Kickoff / PO Creation / Work Order Issue / Silk Dispatch)**:
   * `prepaid` Customer: Requires $\text{order\_paid} \ge 50\% \times \text{pouch\_value} + 100\% \times \text{cylinder\_cost}$ (`400 gate1_prepaid_unpaid` / `400 print_tool_unpaid`).
   * **Cylinder Prepayment Invariant**: If order includes a new rotogravure cylinder (`print_tool`), **100% of cylinder cost MUST be paid** before cylinder procurement or `PO` proceeds (`400 print_tool_unpaid`).
   * `postpaid` Customer: Bypasses Gate 1 unconditionally.
   * Sequential `laminated_pouch` kickoff: After Gate 1 clears, QLSX (`workshop_manager`) or `director` selects `Tuyến` (`in_house | combine | trading`) before `PO` or `SX` starts.
2. **Gate 2 (Accessory Steps & Delivery PX Confirmation)**:
   * `prepaid` Customer: Requires $\text{order\_receivable} == 0$ (`400 gate2_receivable_unpaid`) across **all** accessory `Bước làm` actions (`Nhận thẻ`, `Báo số lượng`, `Hoàn thành bước`, desktop step completion on `Đóng vòi`/`Dập quai`/`Dán tem`) and before confirming `PX` (`Xác nhận giao`).
   * `postpaid` Customer: Bypasses Gate 2 unconditionally.

### 1.5 Computed Completion Flags

* `full = true`: When $\sum \text{net\_delivered\_qty} \ge \text{settled\_qty}$.
* `completed = true`: When `full === true` **AND** `order_receivable === 0` (`Cần hoàn khách` still surfaces if `order_paid > amount_to_collect`).

---

## 2. Work Order (`work_order` — `SX`)

Represents workshop processing for one sales order line or stock replenishment run.

### 2.1 Origins

* `sales`: Driven by a `sales_order_line_id`. Gate 1 & `Tuyến` passed -> Issues BOM & dispatches machine steps -> Terminal `Bước làm` output updates `settled_qty` -> Delivers finished output.
* `stock`: Driven by stock replenishment (exclusive to `tui_ngcs`). Plain printed film laminated/cut into blank pouches returned into warehouse stock.

### 2.2 State Machine

| State (`state`) | Semantic Meaning |
| :--- | :--- |
| `draft` | `Nháp lệnh` created by Workshop Manager / Director; editable BOM issue quantities. |
| `ready` | `Sẵn sàng` (`Duyệt / Xuất vật tư` immediately issues BOM materials). |
| `in_progress` | `Đang làm`; technician claimed `Bước làm` card; machine actively running. |
| `done` | `Xong`; terminal `Bước làm` actual good output (`produced_qty`) verified. |
| `cancel` | `Đã hủy`; allowed from `draft` or from `ready` before any `Bước làm` output is recorded (executing atomic `issue_return`). |

Rework uses a standard new `SX` (reason in `Ghi chú`, editable draft BOM issues, and `correct_step_report` on any overstated prior step so summed `produced_qty` never double-bills).

---

## 3. Delivery Note (`delivery_note` — `PX`)

Deducts finished stock from warehouse and delivers finished goods to the customer.

### 3.1 Eligibility & State Machine

* **Finished Readiness Gate (`Chờ giao`)**: An order enters delivery only for `deliverable_qty > 0` where `!full`, `!silk_job_pending`, `gate2Passed`, and finished output is complete (`in_returned_good_qty - delivered_qty` when `print_type === 'silk_screen'`, `produced_qty - delivered_qty` requiring `produced_qty > 0` when workshop `SX` applies — never dispatching un-worked raw stock before required `IN`/`SX`).

| State (`state`) | Semantic Meaning |
| :--- | :--- |
| `delivery_draft` | `Nháp phiếu giao`; `warehouse` drafts physical count + required `<= 5 MiB` proof photo on `/floor/inventory` (or created by Accountant/Director on Desktop); no stock deducted yet. |
| `delivery_done` | `Đã giao` (`Xác nhận giao`); strictly Accountant/Director confirms departure; requires `<= 5 MiB` proof photo; deducts stock & updates delivered ledger. Immutable once posted. |
| `cancel` | `Đã hủy`; cancelled only while `delivery_draft`. |

### 3.2 Returns Handling (`is_return = true` — `Phiếu thu hồi hàng`)

* Defective or rejected goods are returned via a `PX` with `is_return = true` (`return_qty <= delivered - prior_returns`) pointing to `return_against` on a `delivery_done` `PX`, requiring `Lý do trả` and `<= 5 MiB` photo.
* Re-enters warehouse stock, reduces `net_delivered` count on sales order, and reduces receivable / opens `Cần hoàn khách` without cancelling the original sales order.

---

## 4. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `invalid_customer` | Partner not found, lacks customer role, or inactive. |
| `400` | `empty_order` | Order contains zero item lines. |
| `400` | `line_missing_price` | An order line has null or non-positive unit price. |
| `400` | `invalid_unit_price` | Invalid integer price (`<= 0`) or `sales` setting `tui_ngcs` below catalog `selling_price`. |
| `400` | `mixed_print_type` | Order lines mix incompatible `print_type` values. |
| `400` | `product_not_saleable` | Inactive product, missing fixed-group BOM at confirm, or missing `laminated_pouch` BOM when picking `in_house`/`combine`/`trading+tag` via `/route`. |
| `400` | `missing_brand` | `tui_ngcs` or `single_film_pouch` line lacks brand attribute. |
| `400` | `missing_route` / `mixed_route` | Laminated pouch lacks `Tuyến` before `PO`/`SX`, or order mixes incompatible groups/routes. |
| `400` | `missing_design_file` | `new_print` or `reprint_edit` order confirmed without design file. |
| `409` | `reprint_lock_unresolved` | Reprint order lacks design file and historical order holds none. |
| `400` | `print_tool_unpaid` | Gate 1 triggered without 100% cylinder prepayment. |
| `400` | `gate1_prepaid_unpaid` | Gate 1 triggered without 50% pouch deposit on prepaid account. |
| `400` | `gate2_receivable_unpaid` | Accessory `Bước làm` or `PX` confirmation attempted while receivable remains on prepaid account. |
| `400` | `line_locked_by_child` | Attempting to edit line after `PO`, `SX`, `IN`, or `PX` child exists. |
| `409` | `live_children` | Cancelling confirmed `sale` order while live child docs exist (lists children newest-first). |
| `400` | `negative_stock` | Issuance, `IN` dispatch, or `PX` delivery would drive stock below zero. |
| `400` | `silk_job_pending` | Attempting `PX` while silk print job (`IN`) is still out. |
