# Money

Owns the customer amounts, money in and money out (`cash_voucher`), refunds, supplier payables, VAT, the invoice flag, and the shape of the reports. Money is not a sales state.

`flow.md` owns when the prepaid gate stops an order. This file owns the amounts.

v3 keeps no statutory ledger. It tracks invoice flag, money in, money out, receivables, and payables following ERPNext's `Payment Entry` shape. §9 states what is stored so a Vietnamese accounting module can be added later.

## 1. Customer money and settlement

### 1.1 Order payment and references (`Payment Entry` shape)

Following ERPNext's `Payment Entry` and `Payment Entry Reference`, v3 keeps no separate customer wallet table (`wallet_allocation` is retired):

- **Header (`cash_voucher`)**: stores the voucher code (`PT-YYMM-NNN` or `PC-YYMM-NNN`), `kind` (`receive` or `pay`), `category`, `partner_id` (nullable for non-partner spending or scrap sales), `account` (`sacom`, `acb`, `vietcom`, `cash`), `unit` (`van_phat`, `blowing_machine`), total `amount` (`> 0`), `state` (`draft`, `posted`, `cancel`), and `note`.
- **Reference lines (`cash_voucher_line` / `Payment Entry Reference`)**: each line allocates `allocated_amount > 0` from the voucher to one target document (`sales_order_id`, or a supplier document `purchase_order_id` / `receipt_id` / `print_job_id`), with `sum(allocated_amount) <= voucher.amount`.
  - **Prepaid customer (`prepaid`)**: normally pays per order; creating a `PT` from an order Drawer (or picking one order) creates one reference line with `allocated_amount = amount`.
  - **Postpaid customer (`postpaid`) and suppliers**: may settle multiple orders or purchase documents in one transfer; one `PT` or `PC` carries one reference line per settled document.
  - **Unallocated advance (`Đã thu chưa gán`)**: `unallocated_amount = voucher.amount - sum(allocated_amount)`. When a customer transfers an advance before an order exists or overpays, the unallocated remainder stays on that `PT` voucher; the accountant may later attach new reference lines from that `PT` to open orders until `unallocated_amount = 0`.

Only `posted` vouchers move money:

```
amount_to_collect = order_total until a settled quantity is entered, then settlement_total
order_paid        = sum(allocated_amount on posted receive vouchers for this order)
                  - sum(allocated_amount on posted customer_refund pay vouchers for this order)
order_receivable  = max(0, amount_to_collect - order_paid)
```

- Cash and bank transfers use the same `cash_voucher` table. The account on the voucher (`sacom`, `acb`, `vietcom`, `cash`) is a note.
- Money allocated to an order covers the **tool first**: the cylinder charge on the order's tool line, then the offset `plate` fee on the order. The remainder counts toward goods.

### 1.2 Payment mode and the two prepaid gates

Payment mode is a field on the partner's customer role, `prepaid` or `postpaid`. Every order snapshots it at creation. There is no per-order override. Changing the customer mode affects new orders only.

A new customer role starts `prepaid`. Only a Director may move a customer role from `prepaid` to `postpaid`. The move is one way: a save that sets a `postpaid` customer role back to `prepaid` is refused, and the stored mode does not change. The same partner keeps a separate supplier payment mode, which [§2](#2-supplier-payables) owns.

```
goods       = sum(line.quantity * line.unit_price)
cylinder    = sum(tool_line.quantity * tool_line.unit_price)
plate       = the offset plate fee on the order
tool        = cylinder + plate
order_total = round((goods + tool) * (1 + vat_rate))
```

| Mode and money received | What happens |
| :--- | :--- |
| `postpaid` | no gate. The order proceeds straight through |
| `prepaid`, `order_paid = 0` (Gate 1) | **nothing proceeds.** No order purchase, no work order, no print dispatch |
| `prepaid`, `order_paid > 0` | the UI displays `order_total`, `order_paid`, `order_receivable`, and the suggested `required_deposit`; the accountant and QLSX check the received deposit and proceed without a separate override button |
| `prepaid`, before running accessories or confirming delivery `PX` (Gate 2) | accessory steps and confirming `delivery_done` are refused while `order_receivable > 0` (`Còn phải thu > 0`) |

- Unit prices are ex-VAT. VAT applies to goods and tool at the same rate.
- The unit price includes the printing. Silk, rotogravure, and offset never appear as a separate line.
- A cylinder is charged once per design. A reprint reuses the customer's cylinder and carries no cylinder charge. The offset plate fee is charged once, on the first order of that design.
- Suggested deposit reference shown on the order:
  - `rotogravure`: `goods_vat / 2 + tool_vat`
  - `offset`: `(goods_vat + tool_vat) / 2`
  - `silk_screen`, `no_print`: `goods_vat / 2`

### 1.3 Automatic production-driven settlement

```
settlement_qty   = line.produced > 0 ? line.produced : line.ordered
goods            = sum(settlement_qty * line.unit_price)
settlement_total = round((goods + tool) * (1 + vat_rate))
due              = max(0, settlement_total - order_paid)
```

- While `produced = 0` on a line, `settlement_qty = ordered` and `amount_to_collect = order_total`.
- As soon as the main production step (`cut` or `laminate`) reports actual good output (`produced > 0`), `amount_to_collect` automatically updates to `settlement_total` and `due` (`order_receivable`) updates to `max(0, settlement_total - order_paid)` without any manual "quantity lock" button.
- Before running an accessory step (`fit_spout`, `fit_handle`, `fit_tag`) or confirming a delivery (`delivery_done`) on a `prepaid` order, `due` (`order_receivable`) must be `0`.
- If an accessory step damages bags (e.g., 40,400 down to 40,370), `produced` (the last finished step's good output) updates automatically to `40,370` and `settlement_total` recomputes immediately.
- A postpaid order opens its receivable on delivery, on the delivered goods plus any new tool.

## 2. Supplier payables

A partner holds one payment mode on its supplier role, in the same two words as the customer role. The
default is `prepaid`.

| Mode | Label |
| :--- | :--- |
| `prepaid` | Trả trước |
| `postpaid` | Trả sau |

Prepaid means the money is paid before the goods are received, either as a deposit or at the moment of
receipt. Postpaid means the goods are received first and the payment happens later. The customer role stores
its own value, so one partner is a `prepaid` customer and a `postpaid` supplier at the same time; the two
values never overwrite each other.

- Only a supplier role on `postpaid` leaves the payable open. A supplier role that pays at receipt is `prepaid`.
- A receipt from a `prepaid` supplier opens no payable. Posting it without a prepaid voucher that already covers it is refused; the voucher comes first.
- A `silk` supplier role is always `postpaid`.
- The one-way rule is a customer rule and does not apply to the supplier side; [§1.2](#12-payment-mode-and-the-two-prepaid-gates)
  owns it.
- A material payable opens when goods are received, on the received quantity.
- A print payable opens on the returned quantity when the goods are weighed in kilograms, and on the ordered
  quantity when they are counted in pouches, because nobody counts a pouch at the door ([supply.md §7.4](supply.md#74-payable)).
- The amount is quantity × document unit price, plus VAT at the document snapshot rate. Supplier prices are ex-VAT.
- The ordered quantity alone creates no payable. A written-off print quantity creates no payable.
- A return to the supplier reduces received quantity, stock, and the open payable.
- A return first consumes the receipt's open payable; only the remainder becomes a `receive` voucher with the content **NCC hoàn tiền trả hàng**. When the receipt is fully paid, the supplier owes the whole returned value. v3 keeps no supplier credit balance and no debit note, and one returned value is never recorded twice.
- A cancelled purchase order or print job removes its payable. A received purchase order must be returned before it can be cancelled.
- Rulings absorbed here: `v3-prepaid-receipt-no-payable-2026-11-06`, `v3-supplier-return-partial-paid-2026-11-06`.
- One payment voucher belongs to one supplier and may cover many documents of that supplier. Each line allocates an amount to one document. The total never exceeds the open payable; partial payment is allowed.

## 3. Refunds and overpayments

- If `order_paid > amount_to_collect` (for example, after the settled quantity on a line is reduced due to accessory loss, or after an order is cancelled following a deposit), the excess (`order_paid - amount_to_collect`) is refunded via a `pay` cash voucher (`PC-YYMM-NNN`, category `customer_refund` / **Hoàn khách**) with a reference line linked to that order.
- When the accountant creates a `customer_refund` voucher (`PC-YYMM-NNN`), it starts in `draft` and requires the Director's approval to become `posted`. When the Director creates it directly, it is `posted` on creation.
- On a cancelled order (`cancel`), if the cylinder was already produced, the cylinder charge stays and the customer keeps the cylinder; any agreed cancellation charge is entered manually and the remaining paid amount is refunded via `PC` (or re-allocated to the amended order).
- On a customer return ([flow.md §6](flow.md#6-deliveries)), the return delivery rows (`is_return`) post first, then the Director cancels the order and any paid goods amount is refunded via `PC`. Returned goods are waste and never re-enter stock.

## 4. Money in and money out

A money movement is a `cash_voucher` with kind `receive` (Phiếu thu) or `pay` (Phiếu chi). The word
`receipt` is reserved for goods arriving and is never used for money. The word `payment` alone is never
used either; it is always `cash_voucher` kind `pay`.

### 4.1 States and approval (`draft`, `posted`, `cancel`)

| Actor & voucher kind | Initial state on create | Who approves (`draft → posted`) |
| :--- | :--- | :--- |
| `sales` creates `PT` (`customer_receipt`) | `draft` | `accountant` or `director` |
| `accountant` creates `PT` or normal `PC` (non-`customer_refund`) | `posted` (1 step) | — (creating it is the confirmation) |
| `accountant` creates `PC` (`customer_refund`) | `draft` | `director` |
| `director` creates any `PT` or `PC` | `posted` (1 step) | — (creating it is the confirmation) |

- A `draft` voucher moves no money. Only a `posted` voucher counts toward `order_paid`, unallocated advances, or supplier payables.
- A voucher belongs to one customer, one supplier, or no partner (`scrap_sale`, `salary`, `operations`, `logistics`, `other`), and may carry reference lines (`cash_voucher_line`) to one or several documents of that partner.
- The amount is greater than zero. Once `posted`, the voucher header and existing reference lines are immutable; the accountant or Director may only attach new reference lines to consume remaining `unallocated_amount` on a `posted` `receive` voucher, or cancel the voucher (`posted → cancel`) with a reason recorded in `change_log`.
- A `draft` voucher may be cancelled (`draft → cancel`) by its creator, the accountant, or the Director.
- A reference line may be recorded while the target order is `draft` or `sale`. A `cancel` order takes no new `receive` allocation.
- Posting or cancelling a voucher, or attaching a reference line, updates `order_paid` and `order_receivable` immediately.
- An unallocated `receive` voucher (`unallocated_amount > 0`) is a customer advance (**Đã thu chưa gán**), not revenue.
- Money in uses `PT-YYMM-NNN`. Money out uses `PC-YYMM-NNN`. `TD` is legacy and never used.
- The account note is `sacom`, `acb`, `vietcom`, or `cash`, chosen on each voucher. It never changes an amount.
- Every voucher is created explicitly when money moves (no hidden `origin = auto` background vouchers). Salary, logistics, operations, and scrap sales are recorded in the same `cash_voucher` table using their respective `category`.
- A scrap sale is a money-in voucher (`category = scrap_sale`) with no customer required: the buyer's name is in `note`, the content is **Bán phế liệu**, and the voucher follows the money into the fund ([supply.md §6.1](supply.md#61-scrap)).

## 5. Receivables and revenue

| Mode | Receivable opens | Amount |
| :--- | :--- | :--- |
| `prepaid` | at `sale`, revised automatically when `produced > 0` | order total, then settlement total − paid |
| `postpaid` | at delivery | delivered goods + tool − paid |

- A `draft` opens no receivable. A prepaid `sale` opens one at the order total; a postpaid order opens one at delivery.
- A prepaid deposit is a customer advance, not revenue.
- Revenue is recognised on delivery, at the delivered value, with VAT shown separately. A return row reverses the whole delivered value of the batch.
- A sales record can still have a receivable when `full` is true. `full` never clears a balance. The order is `completed` only when it is `full` and the receivable is zero, and only then does it leave the tracking list.
- A cancelled order leaves receivables. A paid order stays in history with a zero balance.
- The invoice flag never changes the receivable, the prepaid gates, or the settlement amount.

## 6. VAT

VAT is **8 % and fixed**, applied to goods and tool at the same rate, computed on the document total,
and rounded to the nearest đồng. It changes only when a legal document changes it; documents created after
that carry the new rate.

Sales orders, purchase orders, and print jobs store the rate they were created with, so a reprint reads the
rate it was made with. Cash vouchers, work orders, and deliveries store no rate.

There are no line discounts and no order discounts. The unit price is the final price.

## 7. Invoices

v3 tracks only whether an order or a purchase order has been invoiced. It does not issue, number, or
reconcile an e-invoice. Vietnamese e-invoicing is governed by Nghị định 254/2026/NĐ-CP from 2026-07-01,
with guidance in Thông tư 91/2026/TT-BTC; that work happens in the accounting module, not here.

The flag is independent of cash vouchers and creates no receivable.

A delivery produces a **phiếu xuất kho**, not an invoice. The invoice is issued outside the app; here it is
only a flag the accountant sets.

## 8. Reports

| Report | Content |
| :--- | :--- |
| Revenue by month | delivered value, cash collected, outstanding |
| Receivables | by customer, prepaid/postpaid split, **Đã thu chưa gán** (unallocated `PT` balance) |
| Payables | by supplier, prepaid/postpaid mode |
| Unallocated advances | total received, allocated on orders, and **Đã thu chưa gán** per customer |
| Account note | money in and money out by `sacom`, `acb`, `vietcom`, `cash` |
| Aging | receivables age from production settlement or delivery; payables from receipt or return |
| Print outstanding | sent minus returned, grouped by job |
| Scrap | kilograms on hand, kilograms sold, and the value at the expected price |

Every order with a receivable above zero appears in the receivables tab, whether or not it has been
delivered. A completed order never appears there. Nothing else decides where an order is shown.

Cost of goods and gross margin stay out of scope until the material, labour, and print cost source is
agreed. Output, waste, and on-time delivery belong to `supply.md`.

## 9. Accounting readiness

Target regime: **Thông tư 99/2025/TT-BTC**, issued 2025-10-27, effective for fiscal years starting on or
after 2026-01-01, replacing Thông tư 200/2014/TT-BTC. A small enterprise may register **Thông tư
133/2016/TT-BTC** instead. The regime is a per-legal-entity setting with a start date.

v3 stores the following now, so the books can be produced later without migrating data:

| Stored | Feeds |
| :--- | :--- |
| Voucher number (`PT-YYMM-NNN` / `PC-YYMM-NNN`), date, `account`, and `unit` | Sổ quỹ tiền mặt, sổ tiền gửi |
| Fund or bank account on every voucher | same |
| Taxable value and VAT amount per line, with the rate snapshot on the document | Sổ theo dõi thuế GTGT |
| Customer or supplier on every money movement, with the reference line (`cash_voucher_line`) to the document it settles | Sổ chi tiết thanh toán |
| Item, quantity, unit cost, direction on every stock movement | Sổ chi tiết vật liệu, hàng hóa |
| Invoice flag (`invoiced`) | đối soát hóa đơn điện tử |
| No hard delete on a posted document (`cancel` state with reason in `change_log`) | the books must be reproducible |

Account mapping (131, 331, 111, 112, 1331, 33311, 511, 632, 152, 156) is not a v3 column. It lives in a
mapping table owned by the future accounting module, keyed by document type and line type.

## 10. Wording

Use "Tổng cần thanh toán", "Đã thu", "Còn phải thu", "Đã thu chưa gán".

Banned labels are owned by [glossary.md §16](glossary.md#16-banned). This file does not repeat them.
