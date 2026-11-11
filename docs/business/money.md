# Money specification (cash vouchers & financial invariants)

Defines the financial domain model, cash vouchers (`cash_voucher`: `PT` / `PC`), payment allocation lines, ERPNext Payment Entry mapping, prepaid gates (including cylinder & offset plate deposit rules), and blowing machine accounting dimensions.

---

## 1. Cash voucher schema (`cash_voucher`: `PT` / `PC`)

Conforms to ERPNext `Payment Entry` and `Payment Entry Reference`:
* Parent header: `cash_voucher` records transaction fundamentals (amount, direction, party, account, dimension).
* Child lines: `cash_voucher_line` records specific document debt allocations (`allocated_amount`).

### 1.1 Header fields (`cash_voucher`)

| Field | Type | Invariant & Semantic Meaning |
| :--- | :--- | :--- |
| `code` | `string` | Unique document ID: `PT-YYMM-NNN` (Money-in) or `PC-YYMM-NNN` (Money-out). Never edited or reused. |
| `kind` | `enum` | Direction: `receive` (Cash in) or `pay` (Cash out). |
| `category` | `enum` | Purpose: `customer_receipt`, `customer_refund`, `supplier_payment`, `operations`, `salary`, `logistics`, `scrap_sale`, `other`. |
| `partner_id` | `uuid` | Optional foreign key to `partner` (mandatory for customer/supplier categories; null for `salary`). |
| `employee_id` | `uuid` | Optional foreign key to `employee` (mandatory when `category = 'salary'`; null otherwise). |
| `account` | `enum` | Financial account: `cash` (factory safe), `sacom`, `acb`, `vietcom`. |
| `unit` | `enum` | Profit dimension: `van_phat` (General factory) or `blowing_machine` (Blowing team, resin `PO`/`PN`, blowing `PT`/`PC`; customer orders fulfill under `van_phat`). |
| `amount` | `number` | Total voucher value ($\text{amount} > 0$). |
| `state` | `enum` | State: `draft` \| `posted` \| `cancel`. |
| `note` | `string` | Narrative explanation of transaction. |

### 1.2 Allocation lines (`cash_voucher_line`)

* `cash_voucher_id`: Parent voucher foreign key.
* `reference_type`: Target document type (`sales_order` in `draft` or `sale`, `purchase_order`, `receipt`, `print_job`, or `cash_voucher` for `Hoàn khách` refunding an unallocated `PT`).
* `reference_id`: Target document ID.
* `allocated_amount`: Amount allocated to this target ($\text{allocated\_amount} > 0$).

> **Deposit Allocation & Staging**: Because `prepaid` sales orders start in `draft` and require Gate 1 before `draft -> sale` (`Chốt đơn`), minimal `cash_voucher` (`PT` receipt) & `cash_voucher_line` allocation tables live in `src/modules/money/` starting in Stage 3 (`UI-SALES` reads/allocates deposits via the `money` module `public.ts` barrel; Stage 5 builds `/money` UI + `PC` + `Máy thổi`). `order_paid` sums strictly **`state === 'posted'`** `PT` allocations (never unapproved `draft` `PT`s), and `APPROVE_VOUCHER` refuses any `PT` line targeting a `cancel`led order or mismatched `partner_id`. Unconverted `Xin giá` (`quotation`) records never accept `PT` allocations.

**Allocation Invariant**:
$$\sum \text{allocated\_amount} \le \text{amount}$$

**Unallocated Advance (`unallocated_amount`)**:
$$\text{unallocated\_amount} = \text{amount} - \sum \text{allocated\_amount} - \sum \text{posted\_refund\_lines\_targeting\_pt}$$
*Unallocated funds remain directly on the `PT` voucher (`category = 'customer_receipt'`) for future order allocation (`Accountant`/`Director` only). No separate `wallet` table exists.*

### 1.3 Internal transfer (`cash_transfer`, `TR`)

A transfer moves cash between two accounts of one unit. It earns nothing and spends nothing, so it is one document, not a receipt plus a payment, and it lives in its own table rather than borrowing a `cash_voucher` category. That way no total can drift into counting it: the revenue, expense, and fund sums below read `cash_voucher` only and are correct by construction.

| Field | Invariant & Semantic Meaning |
| :--- | :--- |
| `code` | `TR-YYMM-NNN`, unique, never reused. |
| `from_account` | The account the money leaves: `cash`, `sacom`, `acb`, `vietcom`. |
| `to_account` | The account the money enters. Must differ from `from_account`. |
| `unit` | `van_phat` or `blowing_machine`, the same profit dimension a voucher carries. |
| `amount` | Whole đồng, strictly greater than zero. |
| `state` | `posted` or `cancel`. A transfer never waits in `draft`: it posts on create. |
| `note` | Why the cash moved. |

* A transfer carries no partner, no employee, and no allocation line: no debt moves.
* A transfer never counts in `Doanh thu`, `Chi phí`, `Kết quả tháng`, or `Quỹ Máy thổi`, and it never satisfies Gate 1 or Gate 2.
* `accountant` and `director` record one. `sales` is refused.
* Cancelling is the posted-voucher rule: `accountant` or `director`, with a reason written to `change_log`.

---

## 2. State machine & posting workflow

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
| `draft` | `APPROVE_VOUCHER` | `posted` | Accountant (for Sales PT); Director (for refund PC or Sales PT). Refuses cancelled orders. |
| `draft` | `CANCEL_DRAFT` | `cancel` | Creator (`sales` on own `Đơn hàng` draft), Accountant, or Director. |
| `posted` | `CANCEL_POSTED` | `cancel` | `Accountant` or `Director` only; writes reason to `change_log`. Permanently forbidden on `blowing_machine` vouchers in settled months and on `50/50` settlement vouchers. |

*Correction on posted vouchers is by cancellation (`state = cancel`) or explicit `cash_voucher_line` unlink/re-allocation on `posted` `PT` (`Accountant`/`Director` only, freeing allocated funds back to `unallocated_amount`, logged in `change_log`); never negative vouchers or hard deletes.*

---

## 3. Commercial payment gates, cylinders & offset plates

### 3.1 Tooling billing & display rules

* **Visibility inside `Đơn hàng` & `Tổng cần thanh toán`**: Tooling costs (`Trục in` for `rotogravure` `new_print`; `Khuôn in` for first converted `offset` order) render as explicit rows inside the order item table (with no production/delivery bars) and flow directly into:
  $$\text{Tổng tiền} = \sum \text{round}(\text{qty} \times \text{unit\_price}) + \text{Tiền trục/khuôn}$$
  $$\text{VAT 8\%} = \text{round}\big(\text{Tổng tiền} \times 0.08\big)$$
  $$\text{Tổng cần thanh toán} = \text{Tổng tiền} + \text{VAT 8\%}$$
  So accounting (`Kế toán`) always sees the exact full collectible amount without separate hidden charges.
* **Rotogravure Cylinders (`print_tool`: `Trục in`).** Charged ONLY when `print_type === 'rotogravure'` and `order_type === 'new_print'` (converted from `Xin giá` `Chưa có trục` or entered by `accountant`/`director`). `reprint` and `reprint_edit` always add zero cylinder cost (`0`).
* **Offset Plates (`plate`: `Khuôn in`).** Charged ONCE as a lump-sum fee on the **first `offset` order** converted from `Xin giá` (preserved via `product.pending_plate_fee` until confirmed to `sale`, preventing cancel-and-reorder fee bypass); subsequent direct orders on `Đơn hàng` carry `plate_fee = 0`.
* **`silk_screen` & `no_print`**: Always `0` tool cost.

### 3.2 Gate 1: order submit & work / procurement start

* `prepaid` Customer: Order remains in `draft` (blocked from `Submit` / `PO` / `IN` / `SX`) until `posted` `PT` allocations satisfy:
  $$\text{order\_paid} \ge \begin{cases} \text{round}\big(\text{round}(\text{goods} \times 1.08) \times 0.5\big) + \text{cylVat} & \text{if } \text{print\_type} = \text{rotogravure} \\ \text{round}\big(\text{round}((\text{goods} + \text{plate}) \times 1.08) \times 0.5\big) & \text{if } \text{print\_type} = \text{offset} \\ \text{round}\big(\text{round}(\text{goods} \times 1.08) \times 0.5\big) & \text{if } \text{silk\_screen} \lor \text{no\_print} \end{cases}$$
  where $\text{cylVat} = \text{round}(\text{cylinder} \times 1.08)$.
  **Refusal Precedence**: If `print_type === 'rotogravure' && cylVat > 0 && order_paid < cylVat`, refuse with `400 print_tool_unpaid`; otherwise if `order_paid < requiredDeposit`, refuse with `400 gate1_prepaid_unpaid`.
* `postpaid` Customer: Bypasses Gate 1 unconditionally at `Submit` (`Chốt đơn`), and opens `order_receivable = amount_to_collect` upon entering `sale`.

### 3.3 Gate 2: delivery gate

* `prepaid` Customer: Blocked unless:
  $$\text{order\_receivable} == 0$$
  *(Evaluated against original `ordered_qty` ceiling during mid-run accessory steps so `+2%` manufacturing overruns settle cleanly at final delivery `PX` without freezing floor `Bước làm` cards).* Failure refuses with `400 gate2_receivable_unpaid`.
* `postpaid` Customer: Bypasses Gate 2 unconditionally (stays in `Đang xử lý` after delivery until `order_receivable == 0` moves it to `Hoàn thành`).

---

## 4. Cancelled order deposit & overpayment handling

When a confirmed order (`sale`) with collected deposits is cancelled (`cancel`) or short output/customer return creates overpayment (`order_paid > amount_to_collect`, `Cần hoàn khách`):
1. **Unlink / Re-allocate (`Accountant` / `Director`)**: `cash_voucher_line` references can be unlinked/re-allocated (on cancel or by `PT` line unlink/cancellation), leaving freed amounts on `unallocated_amount` to offset another order from that customer.
2. **Refund Action (`Hoàn khách`)**: If cash/bank return is requested, Accountant or Director creates a `PC` (`customer_refund`) referencing the overpaid `sales_order` or `PT`; strictly `Director` approves (`draft -> posted`), which immediately decrements `PT.unallocated_amount` / `order_paid`.

---

## 5. Subcontracted silk screen payables (Thanh Tung)

* Silk print supplier Thanh Tung is `postpaid`.
* **Payable Amount**:
  $$\text{payable\_amount} = \text{returned\_qty} \times \text{unit\_price}$$
  *(Ex-VAT; billed strictly on good output returned to the factory).*
* **Defective Pouches (`damaged_qty`)**:
  * Written off as factory waste (`print_writeoff`) in the stock ledger.
  * No penalty deduction is made against Thanh Tung's payable balance.
* **Payment**: Settled via `PC` (`supplier_payment`) vouchers referencing completed `print_job` records.

---

## 6. Blowing machine dimension (`unit = blowing_machine`)

ERPNext Accounting Dimension tracking for monthly 50/50 profit/loss split between `Vạn Phát` and `Tuệ Nhi` (`Tuệ Nhi` is the 50/50 operating partner on the blowing machine):
* Operating cash inflows (`PT`) and outflows (`PC`) for the blowing unit carry `unit = blowing_machine` and share Vạn Phát's bank/cash accounts (no separate bank accounts or statutory inter-unit debt ledger accounts `TK 136/336`).
* Monthly operating result (`Kết quả tháng`, summing `state === 'posted'` operating vouchers excluding settlement transfers):
  $$\text{Kết quả tháng} = \sum \text{PT (operating)} - \sum \text{PC (operating)}$$
  * `Quỹ Máy thổi` tracks cumulative net cash across **all** `posted` `blowing_machine` `PT`/`PC` vouchers including settlement transfers.
* **Month-End 50/50 Settlement (`Chia 50/50 kết quả tháng`)**: Triggered by `Director` or `Accountant` once `settled_month < currentMonth` (`Asia/Ho_Chi_Minh`) and no `draft` `blowing_machine` vouchers exist in `settled_month`. Generates `PC` (`other`) on profit or `PT` (`other`) on loss split 50/50 between `Vạn Phát` and `Tuệ Nhi` (odd `1đ` assigned to `Vạn Phát`; `0 đ` shares create zero vouchers; `0 đ` months settle with zero vouchers). Settled months lock permanently against creating, posting, editing, or cancelling `blowing_machine` vouchers, and settlement vouchers themselves are unconditionally immutable.

---

## 7. Refusal cases summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `invalid_voucher_amount` | Voucher amount $\le 0$. |
| `400` | `invalid_counter_account` | A transfer names the same account twice. |
| `400` | `allocation_exceeds_amount` | Sum of line allocations exceeds voucher amount. |
| `400` | `over_refund_exceeds_credit` | Customer refund exceeds available overpaid/unallocated balance. |
| `400` | `print_tool_unpaid` | Gate 1 triggered without 100% cylinder prepayment. |
| `400` | `gate1_prepaid_unpaid` | Gate 1 triggered without Gate 1 deposit on prepaid account. |
| `400` | `gate2_receivable_unpaid` | Gate 2 triggered with remaining balance on prepaid account. |
| `403` | `no_permission_refund` | Non-Director attempting to approve a `customer_refund` PC. |
| `400` | `invalid_voucher_state` | Attempting to allocate or modify a cancelled voucher. |
| `400` | `settled_month_locked` | Attempting to create/post/edit/cancel a `blowing_machine` voucher inside a settled month or settle twice. |
