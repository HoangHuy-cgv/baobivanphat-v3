# Money

Owns the three customer amounts, the wallet, money in and money out, refunds, supplier payables, VAT, the invoice flag,
and the shape of the reports. Money is not a sales state.

`flow.md` owns when the prepaid block stops a work order. This file owns the amounts.

v3 keeps no statutory ledger. It tracks invoice flag, money in, money out, wallet and allocation,
receivables, and payables. §9 states what is stored so a Vietnamese accounting module can be added later.

## 1. Customer money and settlement

### 1.1 One wallet

Every customer has one wallet. The wallet is money, not a credit currency.

```
amount_to_collect = order_total until the quantity lock, then settlement_total
order_paid        = money allocated from the wallet onto one order
order_receivable  = max(0, amount_to_collect - order_paid)
wallet_balance    = received - allocated to orders - refunded
```

- Cash and bank transfers enter the same wallet. The account on the voucher is a note.
- A `receive` voucher increases the wallet. An allocation decreases the wallet and increases `order_paid`.
- A wallet cannot go negative. Money is never transferable to another customer.
- Money received but not allocated is **Đã thu chưa gán**, shown on the customer row.

### 1.2 Allocation

Allocation is **FIFO**: the oldest eligible order first, then the next, remainder to the wallet.

- Eligible means `draft` or `sale`. `cancel` and fully paid orders are skipped.
- A delivered order that is not fully paid stays eligible, so money received after delivery is allocated to
  it normally. Money the customer does not owe stays in the wallet and is refunded only when the customer
  asks ([§3.3](#33-refund-method)).
- The accountant may redirect an allocation to a specific order, for example when the customer transfers for one named order. The redirect writes a history entry.
- The accountant may mark a `receive` voucher as a wallet top-up, which allocates nothing.
- Money allocated to an order covers the **tool first**: the cylinder charge on the order's tool line, then the offset `plate` fee on the order. The plate fee has no row and no flag of its own. The remainder counts toward goods. Nothing on `print_tool` records a price or a paid state; the allocation is the only record.
- A postpaid order is not eligible before delivery. Its wallet is used at delivery.
- The system allocates up to the target order's balance; any excess enters the wallet.

### 1.3 Payment mode and the prepaid gate

Payment mode is a field on the partner's customer role, `prepaid` or `postpaid`. Every order snapshots it at
creation. There is no per-order override. Changing the customer mode affects new orders only.

A new customer role starts `prepaid`. Only a Director may move a customer role from `prepaid` to `postpaid`.
The move is one way: a save that sets a `postpaid` customer role back to `prepaid` is refused, and the stored
mode does not change. The same partner keeps a separate supplier payment mode, which [§2](#2-supplier-payables)
owns.

```
goods       = sum(line.quantity * line.unit_price)
cylinder    = sum(tool_line.quantity * tool_line.unit_price)
plate       = the offset plate fee on the order
tool        = cylinder + plate
order_total = round((goods + tool) * (1 + vat_rate))
```

The `print_tool` sum is cylinders only. The `plate` amount belongs to the sales order, and it is written
when `sales` exists. It is charged once, on the first order of a design. A later order of that design adds
no plate amount. Until `sales` exists the fee is not stored, and no `print_tool` row stands in for it.

| Mode and money received | What happens |
| :--- | :--- |
| `postpaid` | no gate. The order proceeds straight through |
| `prepaid`, nothing received | **nothing proceeds.** No purchase order, no work order, no print dispatch |
| `prepaid`, more than 0 and less than the required deposit | the accountant decides whether to go on; the decision and its reason are logged |
| `prepaid`, the required deposit or more | the app advances on its own, no question asked |

- Unit prices are ex-VAT. VAT applies to goods and tool at the same rate.
- The unit price includes the printing. Silk, rotogravure, and offset never appear as a separate line.
- A cylinder is charged once per design. A reprint reuses the customer's cylinder and carries no cylinder
  charge; a customer who already owns it is never charged again. The offset plate fee is charged once, on
  the first order of that design, and a later order of the same design carries none.
- This is the **first gate**: it guards money going out. It covers every step that spends money: an order
  purchase, a work order submit, and a print dispatch. A stock purchase is outside it, because the gate is
  measured on an order and a stock purchase has none ([supply.md §5.1](supply.md#51-two-origins)).
- The bar is the **required deposit** for that order, never a flat half of the total.
- The gate is read at the first spending step and again when a `receive` voucher arrives. A tier 1 edit after
  that does not re-open it: a larger need is a debt question, and the lock answers it. A purchase made again
  after a supplier return reads the gate fresh at that purchase: below the required deposit the accountant
  decides and the decision is logged (decision `v3-rebuy-rereads-prepaid-gate-2026-11-06`).
- A money override never bypasses a missing design file.

The required deposit is measured on the goods and the tool, both with VAT. The tool is the cylinder charge plus any plate fee on the order:

```
goods_vat = round(goods * (1 + vat_rate))
tool_vat  = round(tool * (1 + vat_rate))

required_deposit = goods_vat / 2 + tool_vat          rotogravure
required_deposit = (goods_vat + tool_vat) / 2         offset
required_deposit = goods_vat / 2                      silk_screen, no_print
```

One order carries one route ([supply.md §4](supply.md#4-route-and-step-matrix)), so a deposit figure is shown only when the order carries a single print type; an order mixing print types shows no figure.

A rotogravure order pays half the goods and the whole cylinder, because the cylinder is bought up front. An
offset order pays half of the goods and the plate fee together. Silk screen and no print have no tool. The
offset case is exactly half the total; the rotogravure case is above half whenever a cylinder is bought.

Taking the 200 000 000 order in [example-order.md §1](example-order.md#1-the-order), with a cylinder or a
plate fee priced at 10 000 000:

| Print type | Deposit |
| :--- | :--- |
| `rotogravure` | 216 000 000 / 2 + 10 800 000 = **118 800 000** |
| `offset` | (216 000 000 + 10 800 000) / 2 = **113 400 000** |
| `silk_screen`, `no_print` | 216 000 000 / 2 = **108 000 000** |

The cylinder itself is bought outside the app: v3 holds the customer charge and the cylinder's last location,
and opens no cylinder purchase order. The offset plate fee belongs to the sales order when `sales` exists.
The printer makes the plate inside the print purchase, so there is no plate supplier and no location.

The **second gate** is the settlement in §1.4. The first gate guards money going out; the second guards
goods going out. There is no third money gate.

### 1.4 Settlement after the quantity lock

```
goods            = sum(settlement_qty * line.unit_price)
settlement_total = round((goods + tool) * (1 + vat_rate))
due              = max(0, settlement_total - order_paid)
```

- A prepaid order passes when `due` is zero. There is no override of that due. Until then the order waits
  at the lock: no accessory step runs and nothing is delivered. The lock lands before the first accessory
  step, so this gate sits before the spout when the line has one, and before delivery when it does not.
- A postpaid order does not settle at the lock; its receivable opens on delivery, on the delivered goods plus any new tool.
- Output below the booked quantity lowers the settlement and returns excess to the wallet. Output above raises it and the customer pays the difference.
- `settlement_qty` per group and route is owned by [flow.md §2.1](flow.md#21-quantity-lock).

### 1.5 Actual quantity

`laminated_pouch` `in_house` settles on cut output. `laminated_roll` settles on finished metres. `tui_ngcs`,
`combine`, `trading`, and `single_film_pouch` settle on the booked quantity. A short delivery after the
lock is a refund under §3 and never reopens the lock.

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
- The one-way rule is a customer rule and does not apply to the supplier side; [§1.3](#13-payment-mode-and-the-prepaid-gate)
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

## 3. Refunds

### 3.1 Short delivery

```
delivered_goods = sum(delivered_qty * line.unit_price)
delivered_total = round(delivered_goods * (1 + vat_rate))
tool_charge     = round(tool * (1 + vat_rate))
refund          = max(0, order_paid - delivered_total - tool_charge)
```

- Any delivery below the locked quantity is refunded. There is no fault condition and no rework branch. A return row is not a short delivery: it is refunded by the cancel in §3.4 and never here.
- A cylinder is the customer's property and is never part of delivered goods. A cylinder already charged is not refunded. The offset plate fee is part of the tool amount on the order and is not a stored asset.
- The refund first returns the excess from the order to the wallet. The wallet then covers any cash refund.
- The refund is recorded after delivery is confirmed, and it reduces the receivable without reopening the order.

### 3.2 Cancellation after a deposit

- A deposit never blocks cancellation. The order may be cancelled while it has no live work order, no open print job line, and no received purchase order. A delivered batch whose goods came back does not block it, because the return rows post before the cancel.
- The goods portion allocated to the order returns to the wallet. If the cylinder was not produced, its portion returns too; if it was produced, the full cylinder charge stays and the customer keeps the cylinder. The plate fee is part of the same tool amount: it returns or stays with that charge, and there is no plate to hand over.
- The wallet keeps the money. When the cancelled order is amended, the accountant allocates it to the new
  order; nothing moves by itself.
- Material and conversion cost already spent on WIP is claimed against the deposit ([flow.md §8](flow.md#8-cancel)).

### 3.3 Refund method

A cash refund is a payment voucher, `PC-YYMM-NNN`. The accountant creates it; the Director approves it.
No refund is posted without that approval. The account name on the voucher is a note only.

### 3.4 Goods returned by the customer

A return is the whole batch coming back ([flow.md §6](flow.md#6-deliveries)). The return rows post
first, then the Director cancels the order.

- The goods portion returns to the wallet through §3.2, on the whole delivered value. The quantity the
  warehouse counted is informational only: a lower count at the door is the company's write-off and never
  reduces what the customer gets back.
- When the delivery was unpaid, no wallet money returns, and the record follows §5 like any cancelled
  order.
- A cylinder already charged stays charged, on the same rule as §3.2.
- The returned goods are waste. No stock value returns and nothing re-enters stock.

## 4. Money in and money out

A money movement is a `cash_voucher` with kind `receive` (Phiếu thu) or `pay` (Phiếu chi). The word
`receipt` is reserved for goods arriving and is never used for money. The word `payment` alone is never
used either; it is always `cash_voucher` kind `pay`.

- A voucher belongs to one customer or one supplier, and may be allocated to several documents.
- The amount is greater than zero. The voucher is immutable; a correction is a reversal, never an edit.
- A voucher may be recorded while the order is `draft` or `sale` with an open balance. A `cancel` or fully paid order takes no new allocation.
- A voucher re-checks the prepaid block and the quantity lock immediately after allocation.
- A top-up is a `receive` voucher with no allocation. It is not revenue and not a receivable payment.
- Money in uses `PT-YYMM-NNN`. Money out uses `PC-YYMM-NNN`. `TD` is legacy and never used.
- The account note is `sacom`, `acb`, `vietcom`, or `cash`, chosen on each voucher. It never changes an amount.
- A scrap sale is the only money-in with no customer: the buyer's name is a note, the content is **Bán phế liệu**, and the voucher follows the money into the fund ([supply.md §6.1](supply.md#61-scrap)).
- Sales may create a money-in voucher as a draft; the accountant checks and submits it. A draft voucher moves no money.
- A money-in voucher the accountant creates is posted on creation; creating it is the confirmation.
- A `pay` voucher is approved by the Director or the accountant. Either one approves it, and no other role
  does ([roles.md §2](roles.md#2-matrix)).

### 4.1 Two origins

| Origin | Created by | Example |
| :--- | :--- | :--- |
| `auto` | a document | a refund after short delivery, a supplier payment generated when goods are received |
| `manual` | a user | a `receive` voucher typed in by the accountant, salary, logistics, operations |

Both write the same table with an `origin` field. Salary, logistics, and operations spending are managed
here, not in a separate module.

## 5. Receivables and revenue

| Mode | Receivable opens | Amount |
| :--- | :--- | :--- |
| `prepaid` | at `sale`, revised at the quantity lock | order total, then settlement total − paid |
| `postpaid` | at delivery | delivered goods + tool − paid |

- A `draft` opens no receivable. A prepaid `sale` opens one at the order total; a postpaid order opens one at delivery.
- A prepaid deposit is a customer advance, not revenue.
- Revenue is recognised on delivery, at the delivered value, with VAT shown separately. A return row reverses the whole delivered value of the batch, because the counted quantity is informational only and any shortfall is the company's write-off and never the customer's.
- A sales record can still have a receivable when `full` is true. `full` never clears a balance. The order is `completed` only when it is `full` and the receivable is zero, and only then does it leave the tracking list.
- A cancelled order leaves receivables. A paid order stays in history with a zero balance.
- The invoice flag never changes the receivable, the prepaid block, or the quantity lock.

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
| Revenue by month | delivered value, cash collected, wallet applied, outstanding |
| Receivables | by customer, prepaid/postpaid split, unallocated wallet |
| Payables | by supplier, prepaid/postpaid mode |
| Customer wallet | balance, allocated, and **Đã thu chưa gán** per customer |
| Account note | money in and money out by `sacom`, `acb`, `vietcom`, `cash` |
| Aging | receivables age from the quantity lock or delivery; payables from receipt or return |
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
| Voucher number, date, and its own sequence per fund or bank account | Sổ quỹ tiền mặt, sổ tiền gửi |
| Fund or bank account on every voucher | same |
| Taxable value and VAT amount per line, with the rate snapshot on the document | Sổ theo dõi thuế GTGT |
| Customer or supplier on every money movement, with the document it settles | Sổ chi tiết thanh toán |
| Item, quantity, unit cost, direction on every stock movement | Sổ chi tiết vật liệu, hàng hóa |
| Invoice flag, plus symbol, number, and date when known | đối soát hóa đơn điện tử |
| No hard delete on a posted document | the books must be reproducible |

Account mapping (131, 331, 111, 112, 1331, 33311, 511, 632, 152, 156) is not a v3 column. It lives in a
mapping table owned by the future accounting module, keyed by document type and line type.

## 10. Wording

Use "Tổng cần thanh toán", "Đã thu", "Còn phải thu", "Đã thu chưa gán".

Banned labels are owned by [glossary.md §16](glossary.md#16-banned). This file does not repeat them.
