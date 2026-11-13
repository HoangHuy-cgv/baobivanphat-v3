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
| `category` | `enum` | Purpose: the closed registry in §1.4. `receive` carries `customer_receipt`, `scrap_sale`, `other`; `pay` carries `customer_refund`, `supplier_payment`, `salary`, `operations`, `logistics`, `other`. |
| `partner_id` | `uuid` | Optional foreign key to `partner` (mandatory for customer/supplier categories; null for `salary`). |
| `employee_id` | `uuid` | Optional foreign key to `employee` (mandatory when `category = 'salary'`; null otherwise). |
| `account` | list | Financial account, chosen from the account list edited in `Danh mục → Cài đặt`. Seeded with `cash` (factory safe), `sacom`, `acb`, `vietcom`; adding, renaming, or retiring an account needs no code change. |
| `unit` | `enum` | Profit dimension: `van_phat` (General factory) or `blowing_machine` (Blowing team, resin `PO`/`PN`, blowing `PT`/`PC`; customer orders fulfill under `van_phat`). |
| `amount` | `number` | Total voucher value ($\text{amount} > 0$). |
| `state` | `enum` | State: `draft` \| `posted` \| `cancel`. |
| `note` | `string` | Narrative explanation of transaction. |

### 1.2 Allocation lines (`cash_voucher_line`)

* `cash_voucher_id`: Parent voucher foreign key.
* `reference_type`: Target document type (`sales_order` in `draft` or `sale`, `purchase_order`, `receipt`, `print_job`, or `cash_voucher` for `Hoàn khách` refunding an unallocated `PT`).
* `reference_id`: Target document ID. The stored link is the UUID.
* `allocated_amount`: Amount allocated to this target ($\text{allocated\_amount} > 0$).
* The drawer and the `Phải thu` order subtable may show the target document code (`DH-YYMM-NNN`, `PT-YYMM-NNN`, `TR-YYMM-NNN`, and so on) beside the amount. The code is a display label for the accountant; the link remains `reference_id`.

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
| `from_account` | The account the money leaves, from the editable account list. |
| `to_account` | The account the money enters, from the same editable list. Must differ from `from_account`. |
| `unit` | `van_phat` or `blowing_machine`, the same profit dimension a voucher carries. |
| `amount` | Whole đồng, strictly greater than zero. |
| `state` | `posted` or `cancel`. A transfer never waits in `draft`: it posts on create. |
| `note` | Why the cash moved. |

* A transfer carries no partner, no employee, and no allocation line: no debt moves.
* A transfer never counts in `Doanh thu`, `Chi phí`, `Kết quả tháng`, or `Quỹ Máy thổi`, and it never satisfies Gate 1 or Gate 2.
* `accountant` and `director` record one. `sales` is refused.
* Cancelling is the posted-voucher rule: `accountant` or `director`, with a reason written to `change_log`.

**Cash is counted monthly.** The accountant counts the safe and each bank balance against the ledger, and a difference posts an adjustment voucher with a written reason, the same way a stocktake posts one. No balance is edited in place.

**Bank movements are typed in.** There is no statement import and no bank connection; the accountant records each movement as a voucher.

**Voucher photos are optional.** Only a delivery or receipt photo is mandatory. A cash voucher never requires an attachment.

**E-invoice is a status, not a document.** The app records only whether an order has its electronic invoice issued. Invoicing itself runs in a third-party app; the app never issues, signs, or stores a tax invoice.

**No aging buckets.** A customer's debt is read as one open receivable total; there is no 30/60/90 report and no credit block.

### 1.4 Cash category registry

`category` is the voucher reason printed as `Lý do nộp` on form `01-TT` (`Phiếu thu`) or `Lý do chi` on form `02-TT` (`Phiếu chi`) of Thông tư 99/2025/TT-BTC, effective 2026-01-01. It is a closed registry, never free text. The registry follows ERPNext v16 `Payment Entry` rather than inventing a second document model: `kind` maps to `payment_type` (`receive` / `pay`; an internal transfer is the separate `cash_transfer` document, equivalent to ERPNext `Internal Transfer`), the party maps to `party_type` (`Customer`, `Supplier`, `Employee`, or none), `account` maps to `paid_to` on a receipt and `paid_from` on a payment, and `cash_voucher_line` maps to `Payment Entry Reference`. The category itself is a v3 business reason; ERPNext has no category field, and v3 keeps no statutory account, journal, or e-invoice.

| Kind | Code | Vietnamese label | Party | Allocation |
| :--- | :--- | :--- | :--- | :--- |
| `receive` | `customer_receipt` | Thu khách | Customer required and active | `sales_order` allowed |
| `receive` | `scrap_sale` | Bán phế liệu | None | None |
| `receive` | `other` | Thu khác | Optional | None |
| `pay` | `supplier_payment` | Trả tiền NCC | Supplier required | None until supplier documents exist |
| `pay` | `customer_refund` | Hoàn khách | Customer required | Refund target: overpaid `sales_order` or unallocated `PT` |
| `pay` | `salary` | Lương | Employee required, no partner | None |
| `pay` | `operations` | Vận hành | Optional | None |
| `pay` | `logistics` | Vận chuyển | Optional | None |
| `pay` | `other` | Chi khác | Optional | None |

* `customer_receipt` may carry no line at all: the posted `PT` then holds an unallocated advance for that customer. Sales may create it as a draft on an order in its own customer book; the accountant or Director posts it.
* `scrap_sale` is created by the accountant or Director, never by Sales. It carries no partner and no allocation; it is the money half of the stock adjustment in [supply.md](supply.md) section 2.
* `other` is a manual reason on both sides. It never allocates, and its partner is optional because some cash movements have no counterparty document.
* `customer_refund` is created through the dedicated refund flow, never through the ordinary payment form. Only the Director posts it.
* A posted `PT` allocation label may show the target code; the `Phải thu` order subtable may show `DH-YYMM-NNN`. No other list shows a code under `v3-codes-are-for-machines-2026-11-05`.
* The endpoint shapes, pagination envelope, draft edit rules, and error statuses are in [money-api.md](../tech/money-api.md).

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

* **VAT rate.** One stored setting, default 8, edited in `Danh mục → Cài đặt` by the director or the accountant. Every total on every screen reads that value; no order keeps its own copy.


* **Visibility inside `Đơn hàng` & `Tổng cần thanh toán`**: Tooling costs (`Trục in` for `rotogravure` `new_print`; `Khuôn in` for first converted `offset` order) render as explicit rows inside the order item table (with no production/delivery bars) and flow directly into:
  $$\text{Tổng tiền} = \sum \text{round}(\text{qty} \times \text{unit\_price}) + \text{Tiền trục/khuôn}$$
  $$\text{VAT} = \text{round}\big(\text{Tổng tiền} \times \text{VAT rate}/100\big)$$
  $$\text{Tổng cần thanh toán} = \text{Tổng tiền} + \text{VAT}$$
  So accounting (`Kế toán`) always sees the exact full collectible amount without separate hidden charges.
* **Rotogravure Cylinders (`print_tool`: `Trục in`).** Charged ONLY when `print_type === 'rotogravure'` and `order_type === 'new_print'` (converted from `Xin giá` `Chưa có trục` or entered by `accountant`/`director`). `reprint` and `reprint_edit` always add zero cylinder cost (`0`).
* **Offset Plates (`plate`: `Khuôn in`).** Charged ONCE as a lump-sum fee on the **first `offset` order** converted from `Xin giá` (preserved via `product.pending_plate_fee` until confirmed to `sale`, preventing cancel-and-reorder fee bypass); subsequent direct orders on `Đơn hàng` carry `plate_fee = 0`.
* **`silk_screen` & `no_print`**: Always `0` tool cost.

### 3.2 Gate 1: order submit & work / procurement start

* `prepaid` Customer: Order remains in `draft` (blocked from `Submit` / `PO` / `IN` / `SX`) until `posted` `PT` allocations satisfy:
  $$\text{order\_paid} \ge \begin{cases} \text{round}\big(\text{round}(\text{goods} \times 1.08) \times 0.5\big) + \text{cylVat} & \text{if } \text{print\_type} = \text{rotogravure} \\ \text{round}\big(\text{round}((\text{goods} + \text{plate}) \times 1.08) \times 0.5\big) & \text{if } \text{print\_type} = \text{offset} \\ \text{round}\big(\text{round}(\text{goods} \times 1.08) \times 0.5\big) & \text{if } \text{silk\_screen} \lor \text{no\_print} \end{cases}$$
  where $\text{cylVat} = \text{round}(\text{cylinder} \times 1.08)$.
  **Refusal Precedence**: If `print_type === 'rotogravure' && cylVat > 0 && order_paid < cylVat`, refuse with `400 print_tool_unpaid`; otherwise if `order_paid < requiredDeposit`, refuse with `400 gate1_prepaid_unpaid`.
* `postpaid` Customer: Bypasses Gate 1 at `Submit` (`Chốt đơn`), and must pay in full before accessory attachment and before delivery. Opens `order_receivable = amount_to_collect` on entering `sale`.
* `credit` Customer: Bypasses the 50% goods deposit. The 100% cylinder prepayment still applies for `rotogravure` (`400 print_tool_unpaid`). Gate 2 is bypassed: the goods leave with the receivable open and the order completes only when it is collected.

### 3.3 Gate 2: delivery gate

* `prepaid` Customer: Blocked unless:
  $$\text{order\_receivable} == 0$$
  *(Evaluated against original `ordered_qty` ceiling during mid-run accessory steps so `+2%` manufacturing overruns settle cleanly at final delivery `PX` without freezing floor `Bước làm` cards).* Failure refuses with `400 gate2_receivable_unpaid`.
* `postpaid` Customer: Blocked exactly like `prepaid`; full payment is required before accessory attachment and before delivery (`400 gate2_receivable_unpaid`).
* `credit` Customer: Bypasses Gate 2. The order stays in `Đang xử lý` after delivery until `order_receivable == 0` moves it to `Hoàn thành`.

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

**Three parties, one legal entity.** `Vạn Phát` is the only legal entity. It holds the tax code, issues invoices, and owns the bank and cash accounts. `Máy thổi` is an independent operating unit and film supplier with no legal identity and no bank account. It buys resin, sells film to `Vạn Phát` and `Tuệ Nhi`, and every payment runs through a `Vạn Phát` account. `Tuệ Nhi` is the external 50/50 operating partner. She buys film from `Máy thổi`, sells to other customers, sells to `Vạn Phát`, and contributes capital to `Máy thổi`. There is no second company, no separate bank account, and no statutory inter-unit debt account `TK 136/336`.

**Result is accrual, not cash.**
$$\text{Kết quả tháng} = \text{doanh thu hóa đơn bán màng cho Vạn Phát và Tuệ Nhi} - \text{chi phí hóa đơn (nhựa, điện, nước, lương, khác)}$$
Money collected or paid in the month does not change the result. `Quỹ Máy thổi` is the running balance of `posted` `PT` minus `PC` tagged `blowing_machine`, including payouts and contributions. It is a fund balance, not a bank balance, and it does not have to reach zero.

**Close locks the numbers.** The `accountant` closes one month after it ends, alone, so the close never waits for a second signature, when no `draft` `blowing_machine` voucher exists in it. The close stores revenue, cost, result, and each owner's 50/50 share (odd `1đ` to `Vạn Phát`), then locks the month against creating, posting, editing, cancelling, or unlinking `blowing_machine` documents dated in it. A zero-result month still closes and locks. Closing creates no cash voucher and changes no fund. The closed numbers never change afterwards.

**Payout and contribution are separate cash events.**
* Profit share: each owner's half is a `due-to`. A payout is a `PC` (`other`) tagged `blowing_machine` and `settlement_month`. `Vạn Phát`'s payout is an internal reallocation; `Tuệ Nhi`'s payout is real cash leaving the account. A payout may be smaller than the share, and the rest stays due.
* Loss share: each owner's half is a cash call of the same size. `Vạn Phát` has already advanced the operating cash, so its half is an internal `PT` that recognises the advance, and `Tuệ Nhi`'s half is a real `PT` collected from her. With an 80 triệu loss, each side contributes 40 triệu and `Tuệ Nhi` pays 40 triệu to `Vạn Phát`, which returns the fund to zero.
* A payout or contribution never changes the closed result, and it cannot exceed the owner's remaining share.

**Bridge until trade documents exist.** Revenue and cost come from the purchase and sales documents between the three parties. Those documents are not built yet, so the first close accepts revenue and cost entered by the accountant for the month and stores them. Both sides are entered **by category**, using the same registry as `Vạn Phát` (§1.4) with `unit = blowing_machine`; there is no separate blowing category list. The target derives both numbers from documents; the manual entry is a bridge and is removed when the documents land.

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
| `400` | `invalid_account` | Account is not in the editable account list. |
| `400` | `invalid_unit` | Accounting unit is not `van_phat` or `blowing_machine`. |
| `400` | `invalid_category` | Category is not in the registry for this voucher kind. |
| `400` | `invalid_kind` | A ledger filter names a kind other than `receive` or `pay`. |
| `400` | `voucher_not_editable` | Edit attempted on a posted or cancelled voucher. |
| `400` | `invalid_page` | Page or limit is outside the accepted range. |
| `400` | `invalid_span` | A ledger filter names a time span other than `today`, `week`, `month`, or `all`. |
| `400` | `invalid_reference` | An allocation line names a reference type the money desk cannot resolve. |
| `400` | `invalid_allocation` | Allocation is malformed or points at a different partner. |
| `400` | `invalid_partner` | Partner is missing, inactive, or the wrong role for the category. |
| `400` | `invalid_employee` | A salary voucher names no employee. |
| `400` | `refund_target_missing` | A refund names neither an overpaid order nor an unallocated receipt. |
| `400` | `missing_reason` | A posted cancel or unlink carries no reason. |
| `400` | `invalid_order_state` | Allocation or refund targets a cancelled order. |
| `404` | `order_not_found` | An allocation or refund names a missing sales order. |
| `404` | `voucher_not_found` | A detail, edit, or allocation names a missing voucher. |
