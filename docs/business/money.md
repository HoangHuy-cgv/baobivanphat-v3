# Money Specification (Cash Vouchers & Financial Invariants)

Defines the financial domain model, cash vouchers (`cash_voucher` — `PT` / `PC`), payment allocation lines, ERPNext Payment Entry mapping, prepaid gates, and blowing machine accounting dimensions.

---

## 1. Cash Voucher Schema (`cash_voucher` — `PT` / `PC`)

Conforms to ERPNext `Payment Entry` and `Payment Entry Reference`:
* Parent header: `cash_voucher` records transaction fundamentals (amount, direction, party, account, dimension).
* Child lines: `cash_voucher_line` records specific document debt allocations (`allocated_amount`).

### 1.1 Header Fields (`cash_voucher`)

| Field | Type | Invariant & Semantic Meaning |
| :--- | :--- | :--- |
| `code` | `string` | Unique document ID: `PT-YYMM-NNN` (Money-in) or `PC-YYMM-NNN` (Money-out). Never edited or reused. |
| `kind` | `enum` | Direction: `receive` (Cash in) or `pay` (Cash out). |
| `category` | `enum` | Purpose: `customer_receipt`, `customer_refund`, `supplier_payment`, `operations`, `salary`, `logistics`, `scrap_sale`, `other`. |
| `partner_id` | `uuid` | Optional foreign key to `partner` (mandatory for customer/supplier categories; replaced by `employee_id` when `category = 'salary'`). |
| `account` | `enum` | Financial account: `cash` (factory safe), `sacom`, `acb`, `vietcom`. |
| `unit` | `enum` | Profit dimension: `van_phat` (General factory) or `blowing_machine` (Blowing team). |
| `amount` | `number` | Total voucher value ($\text{amount} > 0$). |
| `state` | `enum` | State: `draft` \| `posted` \| `cancel`. |
| `note` | `string` | Narrative explanation of transaction. |

### 1.2 Allocation Lines (`cash_voucher_line`)

* `cash_voucher_id`: Parent voucher foreign key.
* `reference_type`: Target document type (`sales_order`, `purchase_order`, `receipt`, `print_job`, or `cash_voucher` for `Hoàn khách` refunding an unallocated `PT`).
* `reference_id`: Target document ID.
* `allocated_amount`: Amount allocated to this target ($\text{allocated\_amount} > 0$).

**Allocation Invariant**:
$$\sum \text{allocated\_amount} \le \text{amount}$$

**Unallocated Advance (`unallocated_amount`)**:
$$\text{unallocated\_amount} = \text{amount} - \sum \text{allocated\_amount} - \sum \text{posted\_refund\_lines\_targeting\_pt}$$
*Unallocated funds remain directly on the `PT` voucher (`category = 'customer_receipt'`) for future order allocation (`Accountant`/`Director` only). No separate `wallet` table exists.*

---

## 2. State Machine & Posting Workflow

```
[Creator Authority Routing]
         │
         ├───> Sales creates PT ───────────────────────> draft (Requires Accountant or Director approval)
         │
         ├───> Accountant creates PT / regular PC ────> posted (Immediate ledger posting)
         │
         ├───> Accountant creates customer_refund PC ─> draft (Requires Director approval)
         │
         └───> Director creates any PT / PC ──────────> posted (Immediate ledger posting)
```

**State Transition Matrix**:

| From | Action / Event | To | Required Authority |
| :--- | :--- | :--- | :--- |
| `draft` | `APPROVE_VOUCHER` | `posted` | Accountant (for Sales PT); Director (for refund PC). |
| `draft` | `CANCEL_DRAFT` | `cancel` | Creator, Accountant, or Director. |
| `posted` | `CANCEL_POSTED` | `cancel` | `Accountant` or `Director` only; writes reason to `change_log`. Permanently forbidden on `blowing_machine` vouchers in settled months and on `50/50` settlement vouchers. |

*Correction is by cancellation (`state = cancel`), never reversal vouchers or negative amounts.*

---

## 3. Commercial Payment Gates & Cylinders

### 3.1 100% Cylinder Prepayment Invariant
* Printing cylinders (`print_tool`) are outsourced, customized, irreversible tooling assets.
* **Invariant**: For any order introducing a new cylinder design (`new_print`), **100% of cylinder cost MUST be paid** (either via explicit line allocation or total payment) before cylinder procurement can be confirmed.

### 3.2 Gate 1: Work / Procurement Start
* `prepaid` Customer: Blocked unless:
  $$\text{order\_paid} \ge 50\% \times \text{pouch\_value} + 100\% \times \text{cylinder\_cost}$$
  Failure refuses with `400 gate1_prepaid_unpaid` or `400 print_tool_unpaid`.
* `postpaid` Customer: Bypasses Gate 1 unconditionally.

### 3.3 Gate 2: Delivery Gate
* `prepaid` Customer: Blocked unless:
  $$\text{order\_receivable} == 0$$
  Failure refuses with `400 gate2_receivable_unpaid`.
* `postpaid` Customer: Bypasses Gate 2 unconditionally.

---

## 4. Cancelled Order Deposit & Overpayment Handling

When a confirmed order (`sale`) with collected deposits is cancelled (`cancel`) or short output/customer return creates overpayment (`order_paid > amount_to_collect`, `Cần hoàn khách`):
1. **Unlink / Re-allocate (`Accountant` / `Director`)**: `cash_voucher_line` references can be unlinked/re-allocated (on cancel or by `PT` cancellation/re-allocation), leaving freed amounts on `unallocated_amount` to offset another order from that customer.
2. **Refund Action (`Hoàn khách`)**: If cash/bank return is requested, Accountant or Director creates a `PC` (`customer_refund`) referencing the overpaid `sales_order` or `PT`; strictly `Director` approves (`draft -> posted`), which immediately decrements `PT.unallocated_amount` / `order_paid`.

---

## 5. Subcontracted Silk Screen Payables (Thanh Tung)

* Silk print supplier Thanh Tung is `postpaid`.
* **Payable Amount**:
  $$\text{payable\_amount} = \text{returned\_qty} \times \text{unit\_price}$$
  *(Billed strictly on good pouches returned to the factory).*
* **Defective Pouches (`damaged_qty`)**:
  * Written off as factory waste (`print_writeoff`) in the stock ledger.
  * No penalty deduction is made against Thanh Tung's payable balance.
* **Payment**: Settled via `PC` (`supplier_payment`) vouchers referencing completed `print_job` records.

---

## 6. Blowing Machine Dimension (`unit = blowing_machine`)

ERPNext Accounting Dimension tracking for monthly 50/50 profit/loss split between `Vạn Phát` and `Tuệ Nhi`:
* Operating cash inflows (`PT`) and outflows (`PC`) for the blowing unit carry `unit = blowing_machine` and share Vạn Phát's bank/cash accounts (no separate bank accounts or `TK 136/336`).
* Monthly operating result (`Kết quả tháng`, summing `state === 'posted'` operating vouchers excluding settlement transfers):
  $$\text{Kết quả tháng} = \sum \text{PT (operating)} - \sum \text{PC (operating)}$$
  * `Quỹ Máy thổi` tracks cumulative net cash across **all** `posted` `blowing_machine` `PT`/`PC` vouchers including settlement transfers.
* **Month-End 50/50 Settlement (`Chia 50/50 kết quả tháng`)**: Triggered by `Director` or `Accountant` once `settled_month < currentMonth` (`Asia/Ho_Chi_Minh`) and no `draft` `blowing_machine` vouchers exist in `settled_month`. Generates `PC` (`other`) on profit or `PT` (`other`) on loss split 50/50 between `Vạn Phát` and `Tuệ Nhi` (odd `1đ` assigned to `Vạn Phát`; `0 đ` shares create zero vouchers; `0 đ` months settle with zero vouchers). Settled months lock permanently against creating, posting, editing, or cancelling `blowing_machine` vouchers, and settlement vouchers themselves are unconditionally immutable.

---

## 7. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `invalid_voucher_amount` | Voucher amount $\le 0$. |
| `400` | `allocation_exceeds_amount` | Sum of line allocations exceeds voucher amount. |
| `400` | `print_tool_unpaid` | Gate 1 triggered without 100% cylinder prepayment. |
| `400` | `gate1_prepaid_unpaid` | Gate 1 triggered without 50% pouch deposit on prepaid account. |
| `400` | `gate2_receivable_unpaid` | Gate 2 triggered with remaining balance on prepaid account. |
| `403` | `no_permission_refund` | Non-Director attempting to approve a `customer_refund` PC. |
| `400` | `invalid_voucher_state` | Attempting to allocate or modify a cancelled voucher. |
