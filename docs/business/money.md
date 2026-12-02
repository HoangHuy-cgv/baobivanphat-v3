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
| `category` | `enum` | Purpose: the closed registry in §1.4, 6 `receive` codes and 14 `pay` codes. |
| `partner_id` | `uuid` | Optional foreign key to `partner`; §1.4 says which categories require, allow, or refuse one. |
| `employee_id` | `uuid` | Optional foreign key to `employee`; required for `salary`, optional for `advance_return` and `staff_advance`, null otherwise. |
| `account` | `enum` | Financial account: `cash` (factory safe), `sacom`, `acb`, `vietcom`. |
| `unit` | `enum` | Profit dimension: `van_phat` (General factory) or `blowing_machine` (Blowing team, resin `PO`/`PN`, blowing `PT`/`PC`; customer orders fulfill under `van_phat`). |
| `amount` | `number` | Total voucher value ($\text{amount} > 0$). |
| `state` | `enum` | State: `draft` \| `posted` \| `cancel`, plus `unapproved` for the Director approval gate; §2.1 owns the approval and today's bridge. |
| `note` | `string` | Narrative explanation of transaction. |

### 1.2 Allocation lines (`cash_voucher_line`)

* `cash_voucher_id`: Parent voucher foreign key.
* `reference_type`: Target document type (`sales_order` in `draft` or `sale`, `purchase_order`, `receipt`, `print_job`, or `cash_voucher` for `Hoàn khách` refunding an unallocated `PT`).
* `reference_id`: Target document ID. The stored link is the UUID.
* `allocated_amount`: Amount allocated to this target ($\text{allocated\_amount} > 0$).
* An allocation row shows its target by the stored link, never by a document code; the `Phải thu` order subtable shows no `DH-YYMM-NNN` code.

> **Deposit Allocation & Staging**: Because `prepaid` sales orders start in `draft` and require Gate 1 before `draft -> sale` (`Chốt đơn`), minimal `cash_voucher` (`PT` receipt) & `cash_voucher_line` allocation tables live in `src/modules/money/` starting in Stage 3 (`UI-SALES` reads/allocates deposits via the `money` module `public.ts` barrel; Stage 5 builds `/money` UI + `PC` + `Máy thổi`). `order_paid` sums strictly **`state === 'posted'`** `PT` allocations (never unapproved `draft` `PT`s), and `APPROVE_VOUCHER` refuses any `PT` line targeting a `cancel`led order or mismatched `partner_id`. Unconverted `Xin giá` (`quotation`) records never accept `PT` allocations.

**Allocation Invariant**:
$$\sum \text{allocated\_amount} \le \text{amount}$$

**Unallocated Advance (`unallocated_amount`)**:
$$\text{unallocated\_amount} = \text{amount} - \sum \text{allocated\_amount} - \sum \text{refund\_lines\_targeting\_pt}$$
*Unallocated funds remain directly on the `PT` voucher (`category = 'customer_receipt'`) for future order allocation (`Accountant`/`Director` only). No separate `wallet` table exists. A refund line subtracts whether it is `draft` or `posted`; a cancelled one does not.*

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

### 1.4 Cash category registry

`category` is the voucher reason printed as `Lý do nộp` on form `01-TT` (`Phiếu thu`) or `Lý do chi` on form `02-TT` (`Phiếu chi`) of Thông tư 99/2025/TT-BTC, effective 2026-01-01. It is a closed registry, never free text. The registry follows ERPNext v16 `Payment Entry` rather than inventing a second document model: `kind` maps to `payment_type` (`receive` / `pay`; an internal transfer is the separate `cash_transfer` document of §1.3, equivalent to ERPNext `Internal Transfer`, and never a category), the party maps to `party_type` (`Customer`, `Supplier`, `Employee`, or none), `account` maps to `paid_to` on a receipt and `paid_from` on a payment, and `cash_voucher_line` maps to `Payment Entry Reference`. The category itself is a v3 business reason; ERPNext has no category field.

The external accounting app keeps its books on the Thông tư 99/2025/TT-BTC chart of accounts for regular enterprises. `Reference account` is the account of that chart the external app usually books the counter side to. It is a display note only: v3 keeps no journal, ledger account, tax report, or e-invoice, never posts to the account, and never derives a total from it. The accountant decides the actual booking in the external app.

| Kind | Code | Vietnamese label | Reference account | Party | Allocation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `receive` | `customer_receipt` | Thu khách | `131` | Customer required and active | `sales_order` allowed |
| `receive` | `film_sale_receipt` | Thu tiền màng | `131` | Customer required and active | `film_sale` allowed |
| `receive` | `scrap_sale` | Bán phế liệu | `711` | None | None |
| `receive` | `advance_return` | Hoàn ứng | `141` | Employee optional, no partner | None |
| `receive` | `bank_interest` | Lãi ngân hàng | `515` | None | None |
| `receive` | `supplier_refund` | NCC hoàn tiền | `331` | Supplier required | None |
| `receive` | `other` | Thu khác | `711` | Partner optional | None |
| `pay` | `supplier_payment` | Trả tiền NCC | `331` | Supplier required | `purchase_order` (from `ordered` onward, including prepaid deposits before `PN`) and `print_job` allowed |
| `pay` | `customer_refund` | Hoàn khách | `131` | Customer required | Refund target: overpaid `sales_order` or unallocated `PT` |
| `pay` | `salary` | Lương | `334` | Employee required, no partner | None |
| `pay` | `staff_advance` | Tạm ứng | `141` | Employee optional, no partner | None |
| `pay` | `raw_material_purchase` | Mua NVL | `152` | Partner optional | None |
| `pay` | `tools_purchase` | Mua CCDC | `153` | Partner optional | None |
| `pay` | `machinery_purchase` | Mua máy | `211` | Partner optional | None |
| `pay` | `tax_payment` | Nộp thuế | `333` | None | None |
| `pay` | `social_insurance` | Nộp BHXH | `338` | None | None |
| `pay` | `operations` | Chi phí xưởng | `627` | Partner optional | None |
| `pay` | `loan_interest` | Lãi vay | `635` | None | None |
| `pay` | `logistics` | Vận chuyển | `641` | Partner optional | None |
| `pay` | `office_expense` | Văn phòng | `642` | Partner optional | None |
| `pay` | `other` | Chi khác | `811` | Partner optional | None |

* `customer_receipt` may carry no line at all: the posted `PT` then holds an unallocated advance for that customer. Sales may create it as a draft on an order in its own customer book; the accountant or Director posts it.
* Every other receipt category except `film_sale_receipt` is created by the accountant or Director, never by Sales, and never allocates. A `film_sale_receipt` allocates to posted film sales of the same customer and never to anything else.
* `scrap_sale` carries no partner and no allocation; it is the money half of the stock adjustment in [supply.md](supply.md) section 2.
* A category whose party is None refuses a partner and an employee. A Partner optional category refuses an employee. An Employee optional category refuses a partner.
* `other` is a manual reason on both sides. It never allocates, and its partner is optional because some cash movements have no counterparty document.
* A supplier cash refund of an over-return is a `supplier_refund` voucher: the supplier is the partner and the voucher names no allocation ([supply.md §1.2](supply.md) owns when the refund is due). It is never a `receive` `other` voucher.
* `customer_refund` is created through the dedicated refund flow, never through the ordinary payment form. Only the Director posts it.
* Every payment category except `customer_refund` is offered by the ordinary payment form.
* No list shows a document code; the stored link is the reference.
* The endpoint shapes, pagination envelope, draft edit rules, and error statuses live in `src/modules/money/routes.ts` and the services it calls.

### 1.5 Account totals (`Tài khoản`)

Each of the four accounts (`sacom`, `acb`, `vietcom`, `cash`) shows what v3 recorded moving through it. The server computes the numbers; no screen sums them itself.

* `inTotal` is the sum of `posted` `PT` on the account plus `posted` transfers whose `to_account` is the account.
* `outTotal` is the sum of `posted` `PC` on the account plus `posted` transfers whose `from_account` is the account.
* `balance = inTotal - outTotal`, and the card total is the sum of the four balances, so a transfer never changes it.
* A `draft` or `unapproved` voucher and a cancelled voucher or transfer move nothing. The unit does not matter: a `blowing_machine` voucher still moves money through a `Vạn Phát` account (§6).
* v3 stores no opening balance, so `balance` is the net of what v3 recorded since go-live, not the bank statement balance, and it can be negative. Whether to record an opening balance per account is an open operator question.

### 1.6 Receivable debts (`Phải thu`)

`Phải thu` groups a partner's live orders and shows `Tổng phát sinh`, `Đã thu`, and `Còn phải thu`. A dual-role partner is never netted: its customer debt and its supplier payable stay two separate rows. Each open debt shows the number of days owed, counted from the order date, and the oldest debt sorts first. No aging buckets are built.

---

## 2. State machine & posting workflow

```
[Creator Authority Routing]
         │
         ├───> Sales creates PT ───────────────────────> draft (Requires Accountant or Director approval)
         │
         ├───> Accountant creates PT ─────────────────> posted (Immediate ledger posting)
         │
         ├───> Accountant creates any PC ─────────────> unapproved (today: posted)
         │
         └───> Director creates any PT / PC ──────────> posted (Immediate ledger posting)
```

**State Transition Matrix**:

| From | Action / Event | To | Required Authority |
| :--- | :--- | :--- | :--- |
| `draft` | `APPROVE_VOUCHER` | `posted` | Accountant or Director (for a Sales `PT`, the only `PT` that waits in `draft`). Refuses cancelled orders. |
| `draft` | `CANCEL_DRAFT` | `cancel` | Creator (`sales` on own `Đơn hàng` draft), Accountant, or Director. |
| `unapproved` | `APPROVE_VOUCHER` | `posted` | Director only. |
| `unapproved` | `CANCEL_VOUCHER` | `cancel` | Director only, with a reason in `change_log`; the correction is a new voucher. |
| `posted` | `CANCEL_POSTED` | `cancel` | `Accountant` or `Director` only; writes reason to `change_log`. Permanently forbidden on `blowing_machine` vouchers in settled months and on `50/50` settlement vouchers. |

*Correction on posted vouchers is by cancellation (`state = cancel`) or explicit `cash_voucher_line` unlink/re-allocation on `posted` `PT` (`Accountant`/`Director` only, freeing allocated funds back to `unallocated_amount`, logged in `change_log`); never negative vouchers or hard deletes.*

### 2.1 Spend before approval

With the approval gate, every `PC` an accountant records leaves the safe and lands `unapproved`, and no total, fund, result, or receivable moves until the Director approves it to `posted`. A payment the Director records posts at once. Until the approval gate lands, an accountant `PC` posts on create (the bridge below).

* `unapproved` is immutable in amount, party, account, unit, and allocation. A correction is a Director cancel with a reason, then a new voucher. Its Vietnamese label is `cash_voucher_state/unapproved` in [glossary.md §2.3](glossary.md).
* `PT` is unchanged: a Sales `PT` waits in `draft` for the accountant or the Director, and posts on approval.
* Month close refuses while an `unapproved` voucher is dated in the month (§6).
* The refund guard counts draft and posted refunds (§1.2, §4).

**Bridge.** `/money` gains `unapproved` when an accountant's payment waits for Director approval. Until then an accountant `PC` posts on create.

---

## 3. Commercial payment gates, cylinders & offset plates

### 3.1 Tooling billing & display rules

* **Visibility inside `Đơn hàng` & `Tổng cần thanh toán`**: Tooling costs (`Trục in` for `rotogravure` `new_print`; `Khuôn in` for first converted `offset` order) render as explicit rows inside the order item table (with no production/delivery bars) and flow directly into:
  $$\text{Tổng tiền} = \sum \text{round}(\text{qty} \times \text{unit\_price}) + \text{Tiền trục/khuôn}$$
  $$\text{VAT 8\%} = \text{round}\big(\text{Tổng tiền} \times 0.08\big)$$
  $$\text{Tổng cần thanh toán} = \text{Tổng tiền} + \text{VAT 8\%}$$
  So accounting (`Kế toán`) always sees the exact full collectible amount without separate hidden charges.
  An approved post-sale tool charge adds its pre-VAT amount to `Tổng tiền` before the one VAT step; a `draft` charge adds nothing.
* **Rotogravure Cylinders (`print_tool`: `Trục in`).** Charged ONLY when `print_type === 'rotogravure'` and `order_type === 'new_print'` (converted from `Xin giá` `Chưa có trục` or entered by `accountant`/`director`). `reprint` and `reprint_edit` always add zero cylinder cost (`0`).
* **Offset Plates (`plate`: `Khuôn in`).** Charged ONCE as a lump-sum fee on the **first `offset` order** converted from `Xin giá` (preserved via `product.pending_plate_fee` until confirmed to `sale`, preventing cancel-and-reorder fee bypass). Confirming the order to `sale` consumes the fee. Cancelling a `sale` order before any live child document does not restore the fee, and only a new priced `Xin giá` charges it again. A reorder created directly on `Đơn hàng` carries `plate_fee = 0`, so it is never charged the plate fee again.
* **A cylinder added after `Chốt đơn`.** The order's tool charge is frozen at `Chốt đơn` ([flow.md §2.3](flow.md)) and is never edited afterwards, so a cylinder needed after `sale` is a separate `sales_tool_charge` (`TC-YYMM-NNN`) on that same order, linked to one `print_tool`. It never touches the order's `cylinder_quantity`, `cylinder_unit_price`, or `plate_fee`. An accountant or the director creates the `draft`; a different accountant or the director approves it (the creator never approves their own draft). A `draft` changes no money. Only an `approved` charge joins the order base before VAT, so VAT is computed once over goods + order tool + approved charge base by `orderTotal`, never per charge. An approved charge is immutable, and no charge is created or approved on a completed order (`isCompleted`, [order.ts](../../src/modules/sales/model/order.ts)) or in a settled `blowing_machine` month.
* **`silk_screen` & `no_print`**: Always `0` tool cost.

### 3.2 Gate 1: order submit & work / procurement start

* `prepaid` Customer: Order remains in `draft` (blocked from `Submit` / `PO` / `IN` / `SX`) until `posted` `PT` allocations satisfy:
  $$\text{order\_paid} \ge \begin{cases} \text{round}\big(\text{round}(\text{goods} \times 1.08) \times 0.5\big) + \text{cylVat} & \text{if } \text{print\_type} = \text{rotogravure} \\ \text{round}\big(\text{round}((\text{goods} + \text{plate}) \times 1.08) \times 0.5\big) & \text{if } \text{print\_type} = \text{offset} \\ \text{round}\big(\text{round}(\text{goods} \times 1.08) \times 0.5\big) & \text{if } \text{silk\_screen} \lor \text{no\_print} \end{cases}$$
  where $\text{cylVat} = \text{round}(\text{cylinder} \times 1.08)$.
  **Refusal Precedence**: If `print_type === 'rotogravure' && cylVat > 0 && order_paid < cylVat`, refuse with `400 print_tool_unpaid`; otherwise if `order_paid < requiredDeposit`, refuse with `400 gate1_prepaid_unpaid`.
* `postpaid` and `credit` Customer: Bypass Gate 1 unconditionally at `Submit` (`Chốt đơn`), and open `order_receivable = amount_to_collect` upon entering `sale`.

### 3.3 Gate 2: accessory gate

* `prepaid` and `postpaid` Customer: An accessory stage report is blocked unless:
  $$\text{order\_receivable} == 0$$
  *(The bill follows the quantity to be delivered, so an accessory card waits only on the money for the output that actually exists).* Failure refuses with `400 gate2_receivable_unpaid`. The gate reads `order_receivable` under that delivered-quantity basis, never an ordered-quantity ceiling. The gate governs accessory steps only. Delivery payment is owned by [flow.md §4.1](flow.md): `prepaid` and `postpaid` must be fully paid before `PX`; `credit` delivers first. A `prepaid` or `postpaid` order reaches `Hoàn thành` only once fully collected.
* `credit` Customer: Bypasses Gate 2 unconditionally. A `credit` order stays in `Đang xử lý` after delivery until `order_receivable == 0` moves it to `Hoàn thành`.

---

## 4. Cancelled order deposit & overpayment handling

When a confirmed order (`sale`) with collected deposits is cancelled (`cancel`) or short output/customer return creates overpayment (`order_paid > amount_to_collect`, `Cần hoàn khách`):
1. **Unlink / Re-allocate (`Accountant` / `Director`)**: `cash_voucher_line` references can be unlinked/re-allocated (on cancel or by `PT` line unlink/cancellation), leaving freed amounts on `unallocated_amount` to offset another order from that customer. Sales never unlinks a posted `PT`: a salesperson cancelling a draft that already carries one asks the accountant or the Director to release the money first, and the order screen shows that hand-off instead of an unlink action.
2. **Refund Action (`Hoàn khách`)**: If cash/bank return is requested, Accountant or Director creates a `PC` (`customer_refund`) referencing the overpaid `sales_order` or `PT`; strictly `Director` approves (`unapproved -> posted`), which immediately decrements `PT.unallocated_amount` / `order_paid`. A `draft` refund already counts against the overpaid balance, so the guard cannot be passed twice; `order_paid` drops only when the Director posts it.

---

## 5. Supplier payables (`PO`, `PN`, and Thanh Tung `IN`)

* **Purchase orders (`PO` / `PN`).** Supplier payables group as **one row per `PO`** on `/money` `Còn phải trả`, opening immediately from `ordered` so Accountant or Director may allocate prepaid deposits (`PC` `supplier_payment`) before goods arrive. Every `PO` carries the fixed `8%` statutory VAT rate ([supply.md §1.1](supply.md)). While a `PO` is open (`ordered` or `partial_receipt`), payable basis tracks `max(ordered_qty, net_received_qty)` across lines (including VAT 8%); once `PO` reaches `received` (including manual short close `Chốt nhận đủ`, which cancels the unreceived remainder completely), payable settles strictly to net received quantity minus posted supplier returns (`is_return = true`). The supplier invoice flag (`Đã có` / `Chưa có`) lives on each `PO`.
* **Subcontracted silk screen (`print_job`: `IN`).** Silk print supplier Thanh Tung is `credit` (supplier payment modes are payable terms only: what Vạn Phát owes; no deposit or delivery language). [glossary.md §11](glossary.md) owns the three-mode vocabulary.
* **Silk Payable Amount**:
  $$\text{payable\_amount} = \sum (\text{returned\_qty} \times \text{unit\_price})$$
  *(Ex-VAT 0%; billed strictly on good output returned to the factory using `product.silk_print_price` from `/catalog` in [supply.md §3.1](supply.md) for `tui_ngcs` or the manually entered per-kg rate on `single_film_pouch`).*
* **Defective Pouches (`damaged_qty`)**:
  * Written off as factory waste (`print_writeoff`) in the stock ledger.
  * No penalty deduction is made against Thanh Tung's payable balance.
* **Payment**: Settled via `PC` (`supplier_payment`) vouchers referencing open `purchase_order` or `print_job` records.

---

## 6. Blowing machine dimension (`unit = blowing_machine`)

**Three parties, one legal entity.** `Vạn Phát` is the only legal entity. It holds the tax code, issues invoices, and owns the bank and cash accounts. `Máy thổi` is an independent operating unit and film supplier with no legal identity and no bank account. It buys resin, sells film to `Vạn Phát` and `Tuệ Nhi`, and every payment runs through a `Vạn Phát` account. `Tuệ Nhi` is the external 50/50 operating partner. She buys film from `Máy thổi`, sells to other customers, sells to `Vạn Phát`, and contributes capital to `Máy thổi`. There is no second company, no separate bank account, and no statutory inter-unit debt account `TK 136/336`.

**Result is accrual, not cash.**
$$\text{Kết quả tháng} = \text{doanh thu hóa đơn bán màng cho Vạn Phát và Tuệ Nhi} - \text{chi phí hóa đơn (nhựa, điện, nước, lương, khác)}$$
Money collected or paid in the month does not change the result. `Quỹ Máy thổi` is the running balance of `posted` `PT` minus `PC` tagged `blowing_machine`, including payouts and contributions. It is a fund balance, not a bank balance, and it does not have to reach zero.

**Close locks the numbers.** `Director` or `Accountant` closes one month after it ends, when no `draft` or `unapproved` `blowing_machine` voucher exists in it. The close stores revenue, cost, result, and each owner's 50/50 share (odd `1đ` to `Vạn Phát`), then locks the month against creating, posting, editing, cancelling, or unlinking `blowing_machine` documents dated in it. A zero-result month still closes and locks. Closing creates no cash voucher and changes no fund. The closed numbers never change afterwards.

**Payout and contribution are separate cash events.**
* Profit share: each owner's half is a `due-to`. A payout is a `PC` (`other`) tagged `blowing_machine` and `settlement_month`. `Vạn Phát`'s payout is an internal reallocation; `Tuệ Nhi`'s payout is real cash leaving the account. A payout may be smaller than the share, and the rest stays due.
* Loss share: each owner's half is a cash call of the same size. `Vạn Phát` has already advanced the operating cash, so its half is an internal `PT` that recognises the advance, and `Tuệ Nhi`'s half is a real `PT` collected from her. With an 80 triệu loss, each side contributes 40 triệu and `Tuệ Nhi` pays 40 triệu to `Vạn Phát`, which returns the fund to zero.
* A payout or contribution never changes the closed result, and it cannot exceed the owner's remaining share.

**Source documents replace the bridge.**

* The accountant records daily blown film output on `/blowing`. Each entry stores one `blowing_output` row and exactly one `production_in` row in `blowing_machine`. It writes no `van_phat` ledger row.
* A film sale posts when the accountant creates it. One shared flow, one shared price: every sale names a seller (`Người bán`: `Vạn Phát` or `Tuệ Nhi`) and a customer (`Khách hàng`: a catalog partner, or `Vạn Phát (nội bộ)` when the seller keeps the film). Every sale stores the entered price per kg, subtotal, fixed 8% VAT, and total from the same arithmetic. The API still accepts the old `buyer`/`partnerId` names as aliases of `seller`/`customerId`. Three situations: (a) Vạn Phát self-buy with the internal customer, stock into Vạn Phát, no receivable; (b) Vạn Phát resell to a catalog partner, no stock move; (c) Tuệ Nhi resell to a catalog partner, no stock move and no cash voucher. A resell to a credit-mode partner produces a `blowing_machine` receivable for the full total on its channel.
* Two-tier routing (derived memo, no new voucher): tier 1 is what the seller owes Máy thổi (the sale total per posted sale, grouped per seller in `blowingInternalDebts`); tier 2 is what the end customer owes the seller (the credit-mode receivable above). Tier 1 is scoped to the selected month: only posted sales whose ICT month (`YYYY-MM`) equals the requested month count, so switching months updates both the documents table and the memo together. There is still no statutory inter-unit debt account `TK 136/336` and no supplier payable between Vạn Phát and Máy thổi: tier 1 is a board memo, never a `purchase_order`, never a voucher, never part of the close or the fund.
* A situation (a) sale writes exactly one `film_purchase` copy (`seller = blowing_machine`, unique `film_sale_id`) and one positive `receipt` row in `van_phat` stock. The stock row takes the sale's `createdAt`, so the stock month and the locked blowing month are the same. Editing the sale rewrites the copy and appends a reversal plus the new receipt; cancelling appends the reversal and marks the copy `cancel`. Resell situations (b) and (c) write no purchase copy and move no stock.
* Tuệ Nhi selling to Vạn Phát is a direct `film_purchase` with `seller = tue_nhi` and her active customer partner. It writes the same one `receipt` row and reverses on cancel. It carries no `purchase_order`, no supplier payable, no `cash_voucher`, and no approval step.
* Neither flow has a price list: the purchase copy copies the sale's money fields. Revenue of every posted film sale stays on `blowing_film_sale`; the close below still reads only that table. A partner `PT` receipt voucher of category `film_sale_receipt` allocates to posted film sales of the same partner and clears the blowing receivable line by line; an over-allocation is refused.
* Plastic, electricity, water, and salary each create one separate `cash_voucher` on `blowing_machine`. Plastic uses `raw_material_purchase`, electricity and water use `operations`, and salary uses `salary` with an employee.
* **Blowing debt on the boards.** A resell to a credit-mode partner opens a `blowing_machine` receivable for the full total on its channel (`van_phat` for situation (b), `tue_nhi` for situation (c)); prepaid and postpaid partners open none. A `film_sale_receipt` `PT` from the same partner allocates to posted sales and clears the receivable line by line. Blowing payables read purchase orders with `unit = blowing_machine`, net of received quantity, posted supplier payments, and allocated `supplier_payment` lines; direct cash costs never enter the payable because they are vouchers, not supplier documents.
* `GET /api/money/board` carries both next to the factory boards (append `?month=YYYY-MM` to scope tier 1 to that month; omitted means the current ICT month): `blowingReceivables: { total, partners[] }` with per-partner `code, name, role, paymentMode, channel, totalBilled, totalPaid, receivable` and per-sale `id, code, createdAt, daysOwed, state, quantity, amountToCollect, paid, receivable`, `blowingPayables: { total, partners[] }` with the same partner shape as `payables` plus `unit` on each document, and `blowingInternalDebts: { total, sellers[] }` with per-seller `seller, total` and per-sale `id, code, createdAt, customerId, customerName, quantity, amountToCollect` (tier-1 memo for the selected month only: seller owes Máy thổi; customer `null` reads `Vạn Phát (nội bộ)`).
* `POST /api/money/blowing/close` accepts `{ month }`. It ignores any body `revenue` or `cost`. Revenue is the sum of posted film sale subtotals before VAT in the ICT month. Cost is the sum of posted non-settlement blowing payment vouchers in that month, including other operating costs. Payouts and contributions carry `settlement_month` and never change the result.

---

## 7. Refusal cases summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `400` | `invalid_voucher_amount` | Voucher amount $\le 0$. |
| `400` | `invalid_counter_account` | A transfer names the same account twice. |
| `400` | `allocation_exceeds_amount` | Sum of line allocations exceeds voucher amount. |
| `400` | `allocation_exceeds_payable` | Draft and posted `supplier_payment` allocations on one `PO` or `IN` would exceed its amount. |
| `400` | `over_refund_exceeds_credit` | Customer refund exceeds available overpaid/unallocated balance. |
| `400` | `print_tool_unpaid` | Gate 1 triggered without 100% cylinder prepayment. |
| `400` | `gate1_prepaid_unpaid` | Gate 1 triggered without Gate 1 deposit on prepaid account. |
| `400` | `gate2_receivable_unpaid` | An accessory stage report attempted on a `prepaid` or `postpaid` order that still has a receivable. |
| `403` | `no_permission_refund` | Non-Director attempting to approve a `customer_refund` PC. |
| `400` | `invalid_voucher_state` | Attempting to allocate or modify a cancelled voucher. |
| `400` | `settled_month_locked` | Attempting to create, post, edit, cancel, allocate, or unlink a `blowing_machine` document inside a settled month |
| `400` | `invalid_film_sale` | Film sale buyer, material, kilogram quantity, price, or subtotal is invalid |
| `404` | `film_sale_not_found` | Film sale ID does not exist |
| `400` | `invalid_film_sale_state` | Editing or cancelling a film sale outside `posted` |
| `400` | `invalid_account` | Account is not one of `cash`, `sacom`, `acb`, `vietcom`. |
| `400` | `invalid_unit` | Accounting unit is not `van_phat` or `blowing_machine`. |
| `400` | `invalid_category` | Category is not in the registry for this voucher kind. |
| `400` | `invalid_kind` | A ledger filter names a kind other than `receive` or `pay`. |
| `400` | `voucher_not_editable` | Edit attempted on a posted, unapproved, or cancelled voucher. |
| `400` | `invalid_page` | Page or limit is outside the accepted range. |
| `400` | `invalid_span` | A ledger filter names a time span other than `today`, `week`, `month`, or `all`. |
| `400` | `invalid_reference` | An allocation line names a reference type the money desk cannot resolve. |
| `400` | `invalid_allocation` | Allocation is malformed or points at a different partner. |
| `400` | `invalid_partner` | Partner is missing, inactive, or the wrong role for the category. |
| `400` | `invalid_employee` | A salary voucher names no employee. |
| `400` | `refund_target_missing` | A refund names neither an overpaid order nor an unallocated receipt. |
| `400` | `missing_reason` | A posted cancel or unlink carries no reason. |
| `400` | `invalid_order_state` | Allocation or refund targets a cancelled order, or a post-sale tool charge targets a completed order. |
| `400` | `self_approval` | The creator of a post-sale tool charge attempts to approve their own draft. |
| `400` | `invalid_tool_charge_state` | A post-sale tool charge outside `draft` is edited, approved, or cancelled. |
| `404` | `tool_charge_not_found` | A post-sale charge ID names no charge on the order. |
| `404` | `order_not_found` | An allocation or refund names a missing sales order. |
| `404` | `voucher_not_found` | A detail, edit, or allocation names a missing voucher. |
