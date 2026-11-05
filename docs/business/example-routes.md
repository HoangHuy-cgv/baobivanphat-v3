# Numbers behind the six flows

`example-order.md` is the acceptance script for one order. This file holds the numbers for the other five
flows, one set per row of the [route and step matrix](supply.md#4-route-and-step-matrix), the
stock-replenishment branch in §5.1, and the side-flow checks in §7. A diagram can be drawn and an order
followed without rereading the rules.

Numbers are invented and internally consistent. A build that produces different numbers has broken a rule.

## 1. `laminated_pouch` · `combine`

Buys semi-finished printed pouches, runs accessory steps only. No laminate or cut.

```
20 000 pouch × 5 000              = 100 000 000
tool     2 × 2 500 000           =   5 000 000
subtotal                           = 105 000 000
vat 8 %                            =   8 400 000
order_total                        = 113 400 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Order confirmed | `DH-2611-014` `sale` | 113 400 000 | [flow.md §1](flow.md#1-sales-order) |
| Deposit 60 000 000, required 59 400 000 | `PT-2611-021` | passes the block | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Order purchase of finished pouches, 20 000 at 2 800 | `PO-2611-009` `order` | exactly the ordered quantity | [supply.md §5.1](supply.md#51-two-origins) |
| Receive 20 000 | `PN-2611-012` `receipt_done` | received 20 000 | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| Work order, accessory step only, 20 000 good | `SX-2611-018` | two cards: no work step, one accessory step | [supply.md §4](supply.md#4-route-and-step-matrix) |
| Quantity lock on the booked 20 000 | `DH-2611-014` | `settlement_qty` 20 000 | [flow.md §2.1](flow.md#21-quantity-lock) |
| Deliver 20 000 in one note | `PX-2611-022` `delivery_done` | delivered, but only half paid → `full`, not `completed` | [flow.md §6](flow.md#6-deliveries) |

## 2. `laminated_pouch` · `trading`

Buys finished pouches. Only a tag can put it through the workshop. Postpaid customer, to prove the other money branch.

```
5 000 pouch × 5 000  = 25 000 000
vat 8 %              =  2 000 000
order_total          = 27 000 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Order confirmed for a `postpaid` customer | `DH-2611-016` `sale` | no receivable yet | [money.md §5](money.md#5-receivables-and-revenue) |
| Order purchase of finished pouches, 5 000 at 2 500 | `PO-2611-011` `order` | 12 500 000 | [supply.md §5.1](supply.md#51-two-origins) |
| Receive 5 000 | `PN-2611-015` `receipt_done` | received 5 000 | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| Deliver 5 000 | `PX-2611-025` `delivery_done` | revenue opens now | [money.md §5](money.md#5-receivables-and-revenue) |
| Receivable | — | 27 000 000, paid 0 | [money.md §5](money.md#5-receivables-and-revenue) |

No work order unless the spec carries a tag; then one card, `fit_tag`, applies it before delivery.

## 3. `laminated_roll`

A 700 mm parent roll is bought and split into two 350 mm finished rolls. Film is always metres, and
settlement uses the finished metres, not the raw metres.

```
12 000 m × 18 000                = 216 000 000
tool     3 × 2 500 000           =   7 500 000
subtotal                           = 223 500 000
vat 8 %                            =  17 880 000
order_total                        = 241 380 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Deposit 125 000 000, required 116 100 000 | `PT-2611-030` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Order purchase of printed film, BOM 0,51 raw m per finished metre | `PO-2611-014` `order` | 6 120 m | [supply.md §2](supply.md#2-product-spec-and-bom) |
| Receive 6 120 m | `PN-2611-019` `receipt_done` | stock 6 120 m | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| Laminate and split in one pass, report 12 000 m at 350 mm | `SX-2611-026` | 6 120 m raw in, two lanes: two rolls of 6 000 m | [supply.md §8.3](supply.md#83-execution) |
| Quantity lock on the laminate output | `DH-2611-018` | `settlement_qty` 12 000 m | [flow.md §2.1](flow.md#21-quantity-lock) |
| Settlement | — | 216 000 000 + 7 500 000 + VAT = 241 380 000 | [money.md §1.4](money.md#14-settlement-after-the-quantity-lock) |
| Deliver 12 000 m as two 350 mm rolls | `PX-2611-031` | unit is metres | [flow.md §6](flow.md#6-deliveries) |

## 4. `single_film_pouch`

Bought plain by kilogram against the order, sent to silk, received back, delivered. No work order at all.

```
300 kg × 65 000      = 19 500 000
vat 8 %              =  1 560 000
order_total          = 21 060 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Deposit 11 000 000, required 10 530 000 | `PT-2611-035` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Order purchase of plain pouches, 300 kg at 42 000 | `PO-2611-017` `order` | exactly the ordered quantity | [supply.md §5.1](supply.md#51-two-origins) |
| The purchase order locks the record for Sales | — | — | [flow.md §1.1](flow.md#11-correction-after-submission) |
| Receive 300 kg | `PN-2611-022` `receipt_done` | stock 300 kg | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| Dispatch 300 kg to the silk shop | `IN-2611-007` `sent` | `transfer_out` 300 kg, total unchanged | [supply.md §7.2](supply.md#72-dispatch) |
| Return 295 kg, write off 5 kg with a reason | `IN-2611-007` `closed` | stock −5 kg, no payable on the 5 | [supply.md §7.3](supply.md#73-return) |
| Quantity lock on the booked 300 | `DH-2611-020` | `settlement_qty` 300 | [flow.md §2.1](flow.md#21-quantity-lock) |
| Deliver 295 kg | `PX-2611-037` | 5 kg short | [flow.md §6](flow.md#6-deliveries) |
| Refund | — | 21 060 000 − 20 709 000 = 351 000 | [money.md §3.1](money.md#31-short-delivery) |

Nothing is bought before the customer orders, so no plain pouch sits in stock waiting for a buyer.

## 5. `tui_ngcs`

The factory makes this bag for stock and sells it from the shelf. Stock covers the order almost always, so
the customer waits only for the silk print and the accessories, never for production. §5.1 covers the other
case: stock is zero and the customer still wants that bag. It has no order purchase either way.

```
5 000 pouch × 9 400  = 47 000 000
vat 8 %              =  3 760 000
order_total          = 50 760 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Deposit 26 000 000, required 25 380 000 | `PT-2611-040` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Move 5 000 pouches to the silk shop | stock ledger `transfer_out` | total on hand unchanged | [supply.md §6](supply.md#6-inventory) |
| Dispatch to the silk shop | `IN-2611-011` `sent` | the print job is the record lock for this order | [flow.md §1.1](flow.md#11-correction-after-submission) |
| Return 5 000 | `IN-2611-011` `closed` | payable opens on 5 000 | [supply.md §7.4](supply.md#74-payable) |
| Fit spout on 5 000 | `SX-2611-034` | spout is required, never skipped | [supply.md §8.4](supply.md#84-accessories) |
| Quantity lock on the booked 5 000 | `DH-2611-023` | `settlement_qty` 5 000 | [flow.md §2.1](flow.md#21-quantity-lock) |
| Deliver 5 000 | `PX-2611-044` | delivered, half paid → `full`, not `completed` | [flow.md §6](flow.md#6-deliveries) |

### 5.1 When stock is zero: the customer waits for a run

The bag is produced for stock, before any order: buy printed film, laminate, cut, and the output enters stock
with no customer attached. When stock is zero and a customer still wants that bag, sales takes the order and
the money, and the delivery waits for the next run.

The warehouse counts 200 bags and reports a shortage of 10 000.

```
printed film  10 000 × 200 mm = 2 000 m, plus 2 % = 2 040 m
              2 040 m × 16 000                   = 32 640 000
vat 8 %                                          =  2 611 200
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Warehouse reports the shortage outside the app | — | stock 200 | [flow.md §4.1](flow.md#41-two-origins) |
| Accountant buys printed film on a `stock` purchase order | `PO-2611-020` `stock` | 2 040 m at 16 000, no sales order | [supply.md §5.1](supply.md#51-two-origins) |
| Receive 2 040 m | `PN-2611-026` `receipt_done` | stock 2 040 m | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| QLSX creates a `stock` work order for 10 000 | `SX-2611-040` `stock` | origin `stock`, no accessory card | [flow.md §4.1](flow.md#41-two-origins) |
| Laminate 2 040 m, then cut 10 000 good | job cards | two work steps, no accessory step | [supply.md §8.3](supply.md#83-execution) |
| Output enters stock | — | stock 10 200 bags; no revenue, no receivable | [supply.md §8.5](supply.md#85-output-and-settlement) |

What each side does:

- **Sales is not stopped by an empty shelf.** The order is confirmed, priced, and paid at zero stock,
  because the customer accepts the wait for that exact bag.
- **Delivery is the gate.** A delivery note cannot post against stock that is not there, so the goods wait
  for the run and the silk return, not for an approval.
- **The missing goods are supply, not a new state.** Projected quantity is actual stock plus what is being
  bought and being made, minus what is already promised, so the shortage is a number, not a hidden flag.
- **The run is not tied to the order.** A `stock` purchase order and a `stock` work order carry no sales
  order, so no customer is charged for a run made for the shelf.
- **A wrong guess stays visible.** If 10 000 are built and 3 000 sell, the other 7 000 sit in stock as a
  number, not as a loss buried inside an order.

The spout is not fitted here. A `stock` work order never runs an accessory step; spout, handle, and tag run
on the customer's `sales` work order after the quantity lock, per §5.

## 6. Where each flow is drawn from

One row of the [route and step matrix](supply.md#4-route-and-step-matrix) per flow. The matrix owns the
steps and the refusals; this file owns the numbers.

| Group | Route | Numbers above | Matrix row |
| :--- | :--- | :--- | :--- |
| `laminated_pouch` | `in_house` | [example-order.md](example-order.md) | row 1 |
| `laminated_pouch` | `combine` | §1 | row 2 |
| `laminated_pouch` | `trading` | §2 | row 3 |
| `laminated_roll` | — | §3 | row 4 |
| `single_film_pouch` | — | §4 | row 5 |
| `tui_ngcs` | — | §5 and §5.1 | row 6 |

## 7. Side-flow acceptance

The checks that the six flows above do not exercise. The `#` column is the check number, 1-63. A letter
splits one check into its steps and refusals: `a` is the step that succeeds, and the later letters are the
attempts the build must refuse. Every row carries a number or a refusal, so a build can tell pass from fail.

### 7.1 Steps

| # | Scenario | Step | Document and state | Number | Rule |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1a | Supplier return, open payable | Post a return of 200 m as `wrong_spec` against `PN-2611-004` | `PN-2611-013` `receipt_done`, `is_return` | stock −200 m, payable −3 456 000 | [supply.md §5.5](supply.md#55-supplier-returns) |
| 1b | Supplier return, receipt already paid | Post the same return against a paid receipt | `PN-2611-013` `receipt_done` | `receive` voucher 3 456 000, content **NCC hoàn tiền trả hàng** | [supply.md §5.5](supply.md#55-supplier-returns) |
| 3 | Scrap sale | Weigh 3,4 kg and 2,1 kg, then sell the bag | `PL-2611-001` | 5,5 kg in; buyer 5,2 kg at 6 000 = 31 200, VAT 2 496, total 33 696; `adjustment` 0,3 kg; balance 0 | [supply.md §6.1](supply.md#61-scrap) |
| 5 | Material need | Open the need for `DH-2611-003`, then set the plain-film line to 0 | advisory rows | printed film 4 000 m; plain suggestion 400 m, from 1 000 m need less 600 m on hand; confirmed 0 creates no line | [supply.md §5.3](supply.md#53-material-need) |
| 8 | Print price | Return 4 900 of the 5 000 NGCS large pouches | `IN-2611-011` `closed` | payable 5 400 000 on the 5 000 ordered, not on the 4 900 returned | [supply.md §7.4](supply.md#74-payable) |
| 9 | Print outstanding | Open the job after the partial return | `IN-2611-011` | sent 5 000 less returned 4 000 = 1 000 | [supply.md §7.6](supply.md#76-outstanding-view) |
| 10a | Rework | Open a rework for 30 damaged bags | new `SX` work order with a reason | old step stays `finished`; cost figure 0 | [supply.md §8.6](supply.md#86-rework) |
| 13a | Cancel after deposit | Cancel `DH-2611-003` before the purchase order, then again after the tool is made | `cancel` | before the tool: wallet +120 000 000; after: tool charge 10 800 000 stays, wallet +109 200 000 | [money.md §3.2](money.md#32-cancellation-after-a-deposit) |
| 14a | Refund | Refund the short delivery from `example-order.md` §4 | `PC-2611-003` | 162 000 out; the wallet covers it; the Director approves | [money.md §3.3](money.md#33-refund-method) |
| 15 | Invoice flag | Set the flag on the order and on its purchase order | `DH-2611-003`, `PO-2611-002` | receivable unchanged, 0 | [money.md §7](money.md#7-invoices) |
| 16 | Receivables | Open the list on the day `DH-2611-016` is delivered and unpaid, then after payment | report | 1 order, 27 000 000; 0 once the order is `completed` | [money.md §8](money.md#8-reports) |
| 18 | Pause | Pause one of three running `cut` cards, claim a fourth, then resume | `job_card` `paused` | running 3, then 2, then 3; the fourth claim is accepted only at 2 | [flow.md §4.4](flow.md#44-execution) |
| 19 | Priority | Mark the third of three waiting cards priority | `job_card` flag | queue position 3 becomes 1; the other two keep FIFO order | [flow.md §4.4](flow.md#44-execution) |
| 21 | Accountant voucher | The accountant enters 50 000 000 for `DT-00007` | `PT-2611-050` `receive` | wallet +50 000 000 on creation, one action | [money.md §4](money.md#4-money-in-and-money-out) |
| 22a | Sales draft | Sales enters 50 000 000 for the same customer | `PT-2611-051` `draft` | wallet unchanged, 0 | [money.md §4](money.md#4-money-in-and-money-out) |
| 23 | Lockout | Enter a wrong password five times for one phone, then the correct password | `sign_in_attempt` | five `wrong_password` rows; the sixth attempt is refused with `account_locked` | [roles.md §5](roles.md#5-sign-in-and-lockout) |
| 24 | Permission matrix | The warehouse calls `post_receipt`, then the accountant calls the same action | one route, two sessions | warehouse 403, accountant 200 | [roles.md §2](roles.md#2-matrix) |
| 25 | Unlock | The Director unlocks the account locked by check 23, then signs in | `sign_in_attempt` | one `unlock` row; the correct password returns 200 | [roles.md §5](roles.md#5-sign-in-and-lockout) |
| 27 | First sign-in | Sign in with the temporary password, open home, then change the password | `employee.must_change_password` | `/api/access/me` refuses with 409 `must_change_password`; `/api/auth/change-password` returns 200; home loads | [roles.md §5](roles.md#5-sign-in-and-lockout) |
| 28a | Partner create | The Director creates a partner with the customer role only, with the supplier role ticked and then unticked | `partner`, `code_allocation` | code `DT-00001`, customer mode `prepaid`, the row appears in the catalog list; the typed `tax_code` is stored and shown on the row, and no supplier field is stored | [catalog.md §1](catalog.md#1-partner-master), [platform.md §1](platform.md#1-codes) |
| 29a | Partner edit | The Director saves the name, then saves a second change that moves two fields at once | `change_log` | one row for the first save; two rows for the second, each with the actor, the field, before, and after | [platform.md §2](platform.md#2-change-log) |
| 30a | Customer payment mode | The Director moves the customer role of the partner from check 28 to `postpaid` | `partner` | the stored customer mode is `postpaid` and one row is logged; the supplier mode of another partner does not change | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| 31 | Concurrent creates | Send two partner creates at the same time | `code_allocation` | two `DT` codes, consecutive numbers, no repeat | [platform.md §1](platform.md#1-codes) |
| 32 | Deactivation | The Director deactivates the partner created in check 28 | `partner` | the row leaves the active list and one change-log row names the status field | [catalog.md §1](catalog.md#1-partner-master) |
| 33a | Supplier-role partner | The accountant creates a partner with the supplier role only, kind `material`, mode `postpaid` | `partner`, `code_allocation` | one `DT` code; the row appears in the catalog list with the label NCC | [catalog.md §1](catalog.md#1-partner-master), [platform.md §1](platform.md#1-codes) |
| 34a | Both roles in two steps | The Director creates a `postpaid` customer, then the accountant adds the supplier role, kind `material`, mode `postpaid` | `partner`, `change_log` | one `DT` code for both roles; the second save answers 200, logs one `supplier` row, and the row appears in the catalog list with the label Đối tác and the term Trả sau |
| 34a-1 | A prepaid customer cannot gain the supplier role from the accountant | The Director creates a `prepaid` customer, then the accountant adds the supplier role | `partner` | refused with 403 `no_permission`; the customer role and its mode are untouched, and no `supplier` row is logged | [catalog.md §1](catalog.md#1-partner-master), [roles.md §4](roles.md#4-notes) |
| 35a | Material master | The accountant creates a material | `material`, `code_allocation` | code `NVL-00001`; the row carries the item id a purchase line links | [catalog.md §2](catalog.md#2-material-master), [supply.md §5.2](supply.md#52-shape) |
| 36a | Material edit | The accountant edits the material's name | `change_log` | one row with the actor, the field name, before, and after | [platform.md §2](platform.md#2-change-log) |
| 38a | Unit tag | Post a resin receipt tagged to the machine | `PN-2611-030` `receipt_done` | 2 000 kg enters on `blowing_machine`; Vạn Phát stock unchanged | [unit.md §1](unit.md#1-the-unit-dimension) |
| 39a | Settlement profit | Post the November settlement on a profit of 130 000 000 | `QT-2611-001` | 65 000 000 to Vạn Phát and 65 000 000 to Tuệ Nhi; `unit_result` 0 | [unit.md §3](unit.md#3-monthly-settlement) |
| 40a | Settlement loss | Post the December settlement on a loss of 20 000 000 | `QT-2612-001` | 10 000 000 covered by each; `unit_result` 0 | [unit.md §3](unit.md#3-monthly-settlement) |
| 41a | Result zero | Read the result account after `QT-2611-001` posts | `unit_result` | 0; the internal account still holds the machine stock | [unit.md §3](unit.md#3-monthly-settlement) |
| 42a | Same price | Sell machine film to Vạn Phát and to Tuệ Nhi at 2 000 per metre | two sale lines | both at 2 000; no markup either way | [unit.md §1](unit.md#1-the-unit-dimension) |
| 43a | Machine cost | Pay November electricity on a voucher tagged to the machine | `PC-2611-040` kind `pay` | the voucher is machine cost; Vạn Phát cost unchanged | [unit.md §1](unit.md#1-the-unit-dimension) |
| 45 | Odd settlement split | Post the February settlement on a profit of 130 000 001 | `QT-2602-001` | 65 000 001 to Vạn Phát and 65 000 000 to Tuệ Nhi; `unit_result` 0 | [unit.md §3](unit.md#3-monthly-settlement) |
| 47 | Screen refusal | The warehouse opens the `catalog` route by URL | `catalog` | the refusal page shows `no_permission` and a link home; zero partner or material rows; `/api/catalog/partners` still answers 403 | [roles.md §3](roles.md#3-screen-access) |
| 48a | Unlock control | The Director opens the `catalog` screen, opens the `employee` tab, enters the phone locked by check 23, and presses the unlock control | `sign_in_attempt` | one `unlock` row; the owner signs in with its password afterwards | [roles.md §5](roles.md#5-sign-in-and-lockout) |
| 49a | Product create | The workshop manager creates a `tui_ngcs` product with `stand_up_pouch`, closure `spout`, size `large`, colour `red`, `web_width_mm` 700, and `finished_width_mm` 350 | `product`, `code_allocation` | code `SP-00001`; the row carries the spec and no `lanes`, `has_spout`, or `has_tag`; derived `lanes` is 2 and the derived accessory step is `fit_spout` | [supply.md §2](supply.md#2-product-spec-and-bom), [platform.md §1](platform.md#1-codes) |
| 55 | Derived accessory fields sent | Send `has_spout` true, `has_tag` true, and `lanes` 2 with a product save | `product` | the three fields are ignored, the row stores none of them, and the accessory step comes from closure and features alone | [supply.md §2](supply.md#2-product-spec-and-bom) |
| 63a | BOM versions | The workshop manager saves a BOM version of a product with two material lines, then saves a second version that changes one line and adds a third | `product_component` | version 1 reads back its two lines exactly, version 2 holds three lines, and version 1 is never edited | [supply.md §2](supply.md#2-product-spec-and-bom), [catalog.md §4](catalog.md#4-product-bom-screen) |

### 7.2 Must reject

| # | Scenario | Attempt | Expected |
| :--- | :--- | :--- | :--- |
| 2 | Supplier return | Return 4 100 m against a 4 080 m receipt, or return when on hand is short | refused; a running return never exceeds what was received, and stock cannot go negative |
| 4 | Scrap sale | Sell 6 kg from a 5,5 kg bag; post a `scrap_in` row with no machine step | refused; the bag cannot sell more than it holds, and scrap comes from the end of a run |
| 6 | Material need | Let another product's stock reduce the printed-film suggestion; count plain film of a different spec | refused; only the same spec reduces a plain-film suggestion, and only for plain film |
| 7 | Purchase shape | Save a line with no linked item; put two suppliers on one purchase order | refused; no stock movement without an item, and one purchase order goes to one supplier |
| 10b | Rework | Reopen the finished step instead of opening a new work order | refused; a finished step is never reopened |
| 11 | Kanban | Expect a column for a skipped step; drag a card and expect the quantity to move | refused; a skipped step has no column, and a drag changes no number |
| 12 | Design file | Confirm a printed order with no design file; run `reprint` when the product stores no file | refused; the accountant cannot waive the design file |
| 13b | Cancel | Cancel while a work order is running | refused; the live children are listed first |
| 14b | Refund | Post the refund without the Director | refused; no refund posts without approval |
| 17 | Capacity | Claim a fourth `cut` card while three run; claim a second `laminate` card | refused; a step runs at its capacity, and a pause frees a slot |
| 20 | Priority right | Sales or a technician sets the priority flag | refused; only the workshop manager, the accountant and the Director set it |
| 22b | Sales draft | Sales confirms its own draft | refused; only the accountant confirms a money-in draft |
| 26 | Unlock | The accountant unlocks a locked account | refused; only the Director unlocks |
| 28b | Partner create | The accountant creates a partner with the customer role only | refused with 403 `no_permission`; no `DT` code is spent |
| 29b | Partner edit, whole save | The accountant saves a customer-owned field on the both-role partner from check 34 | refused with 403; no field is written and no change-log row appears |
| 29c | Partner edit, whole save | The Director saves a supplier-owned field on the both-role partner from check 34 | refused with 403; no field is written and no change-log row appears |
| 29d | Partner edit, whole save | Sales saves a supplier-owned field on the both-role partner from check 34 | refused with 403; Sales holds the customer action but no catalog screen, so the screen gate answers first |
| 30b | Customer payment mode | Move a postpaid customer role back to prepaid | refused with 409 `payment_mode_one_way`; the stored value stays `postpaid` |
| 32b | Deactivation | The accountant deactivates the partner from check 28 | refused with 403 `no_permission`; the row stays in the active list |
| 33b | Supplier kind | Create a supplier-role partner with kind `cylinder` | refused with 400 `invalid_supplier_kind`; no row and no `DT` code is spent |
| 34b | Supplier payment mode | Create a supplier-role partner with mode `net30` | refused with 400 `invalid_payment_mode`; no row and no `DT` code is spent |
| 34c | Partner create, both roles in one request | The Director creates a partner whose request also carries the supplier role, or the accountant creates one that also carries the customer role | refused with 403 `no_permission`; no row and no `DT` code is spent |
| 35b | Silk payment | Create a `silk` supplier role on `prepaid` | refused with 400 `supplier_silk_needs_postpaid`; a silk supplier is always `postpaid` |
| 36 | Partner role boundary | The Director creates a partner with the supplier role only | refused with 403 `no_permission`; only the accountant holds the supplier action |
| 37 | Material boundary | The Director creates a material | refused with 403 `no_permission`; only the accountant holds the action |
| 38b | Unit tag | Post a `receipt` with no `unit` | refused; every stock movement carries one unit |
| 39b | Settlement | Post a second `unit_settlement` for November | refused; one settlement per month |
| 40b | Settlement | Post a `unit_settlement` for a month whose `unit_result` is zero | refused; a zero result needs no document |
| 41b | Settlement | Leave the `unit_result` nonzero after settlement | refused; the check fails when the result is not zero |
| 42b | Same price | Sell to Tuệ Nhi above the Vạn Phát price | refused; the machine sells at one price with no markup |
| 43b | Machine money | Pay a machine supplier from a machine bank account | refused; every payment runs through a Vạn Phát account |
| 44 | Internal account | Zero the internal account at month end | refused; the machine keeps its own stock, so the account is not zeroed |
| 46 | Settlement role | Post a `unit_settlement` as the workshop manager | refused with 403 `no_permission`; only the accountant posts a settlement |
| 48b | Unlock control | The accountant opens the `catalog` screen, or calls the unlock route | refused; no unlock control renders on the page, and the route answers 403 `no_permission` (check 26) |
| 50 | `tui_ngcs` without a spout ([supply.md §2](supply.md#2-product-spec-and-bom)) | Save a `tui_ngcs` product with closure `open` | refused with 400 `tui_ngcs_needs_spout`; no row and no `SP` code is spent |
| 51 | `quad_seal` without a side gusset ([pouch-matrix.md §7](pouch-matrix.md#7-required-dimensions)) | Save a `quad_seal` product with length, width, and thickness only | refused with 400 `side_gusset_required`; no row and no `SP` code is spent |
| 52 | `laminated_roll` carrying a `pouch_style` ([supply.md §2](supply.md#2-product-spec-and-bom)) | Save a `laminated_roll` product with `pouch_style` `pillow_bag` | refused with 400 `laminated_roll_has_no_pouch_style`; no row and no `SP` code is spent |
| 53 | Derived `lanes` typed ([supply.md §8.2](supply.md#82-target-width-and-cut-pitch)) | Save a product with `web_width_mm` 700, `finished_width_mm` 350, and a typed `lanes` 3, from a signed-in request on the page because no form control sends `lanes` | refused with 400 `lanes_mismatch`; `lanes` is never stored, and the same save with `lanes` 2 stores the spec without it |
| 54 | Duplicate stocked product ([supply.md §2](supply.md#2-product-spec-and-bom)) | Create a second `tui_ngcs` product with the same `product_group`, `size_class` `large`, and `colour` `red` | refused with 409 `duplicate_stock_product`; the first row stays and no second `SP` code is spent |
| 56 | Price authority ([roles.md §2](roles.md#2-matrix)) | The workshop manager saves a spec change together with a selling price | the spec change is stored and `priceRefused` is true, so no price is written; the Director or the accountant sets the price |
| 57 | `single_film_pouch` carrying a tag ([supply.md §2](supply.md#2-product-spec-and-bom)) | Save a `single_film_pouch` product with feature `tag` | refused with 400 `tag_not_allowed`; no row and no `SP` code is spent |
| 58 | `tui_ngcs` carrying a tag ([supply.md §2](supply.md#2-product-spec-and-bom)) | Save a `tui_ngcs` product with feature `tag` | refused with 400 `tag_not_allowed`; no row and no `SP` code is spent |
| 59 | `tui_ngcs` with another pouch style ([pouch-matrix.md §6](pouch-matrix.md#6-matrix-group-by-style)) | Save a `tui_ngcs` product with `pouch_style` `three_side_seal` | refused with 400 `tui_ngcs_style_fixed`; no row and no `SP` code is spent |
| 60 | `tui_ngcs` with another print type ([pouch-matrix.md §8](pouch-matrix.md)) | Save a `tui_ngcs` product with `print_type` `rotogravure` | refused with 400 `tui_ngcs_print_fixed`; no row and no `SP` code is spent |
| 61 | Partial lane width pair ([supply.md §8.2](supply.md#82-target-width-and-cut-pitch)) | Save a product with `web_width_mm` 700 and `finished_width_mm` 300 | refused with 400 `lanes_not_whole`; no row and no `SP` code is spent |
| 62 | Zero selling price ([roles.md §2](roles.md#2-matrix)) | Save a product with a selling price of 0 | refused with 400 `invalid_selling_price`; no row and no `SP` code is spent |
| 63b | BOM version ([supply.md §2](supply.md#2-product-spec-and-bom)) | A signed-in request targets version 1 from check 63a with changed lines; the screen offers no control that changes a stored version | refused with 409 `bom_version_locked`; version 1 keeps its two lines and version 2 stays the latest |
| 63c | BOM version ([supply.md §2](supply.md#2-product-spec-and-bom)) | A signed-in request for the product from check 63a names a `material` row that is not stored | refused with 400 `unknown_material`; no BOM version is written and no version number is spent |
