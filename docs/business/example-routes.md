# Numbers behind the six flows

`example-order.md` is the acceptance script. This file is not one: it holds the numbers for the other five
flows, one set per row of the [route and step matrix](supply.md#4-route-and-step-matrix), so a diagram can
be drawn and an order can be followed without rereading the rules.

Numbers are invented and internally consistent. A build that produces different numbers has broken a rule.

## 1. `laminated_pouch` · `combine`

Buys semi-finished printed pouches, runs accessory steps only. No laminate, slit, or cut.

```
20 000 pouch × 5 000              = 100 000 000
cylinder 2 × 2 500 000           =   5 000 000
subtotal                           = 105 000 000
vat 8 %                            =   8 400 000
order_total                        = 113 400 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Order confirmed | `DH-2611-014` `sale` | 113 400 000 | [flow.md §1](flow.md#1-sales-order) |
| Deposit 60 000 000, half is 56 700 000 | `PT-2611-021` | passes the block | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Order purchase of finished pouches, 20 000 at 2 800 | `PO-2611-009` `order` | exactly the ordered quantity | [supply.md §5.1](supply.md#51-two-origins) |
| Receive 20 000 | `PN-2611-012` `receipt_done` | received 20 000 | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| Work order, accessory step only, 20 000 good | `SX-2611-018` | two cards: no work step, one accessory step | [supply.md §4](supply.md#4-route-and-step-matrix) |
| Quantity lock on the booked 20 000 | `DH-2611-014` | `settlement_qty` 20 000 | [flow.md §2.1](flow.md#21-quantity-lock) |
| Deliver 20 000 in one note | `PX-2611-022` `delivery_done` | delivered, but only half paid → `full`, not `completed` | [flow.md §6](flow.md#6-deliveries) |

## 2. `laminated_pouch` · `trading`

Buys finished pouches. Never enters the workshop. Postpaid customer, to prove the other money branch.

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

No work order exists at any point.

## 3. `laminated_roll`

Film is always metres. Settlement uses the slit metres, not the ordered metres.

```
12 000 m × 18 000                = 216 000 000
cylinder 3 × 2 500 000           =   7 500 000
subtotal                           = 223 500 000
vat 8 %                            =  17 880 000
order_total                        = 241 380 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Deposit 125 000 000, half is 120 690 000 | `PT-2611-030` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Order purchase of printed film, BOM 1,02 m per metre | `PO-2611-014` `order` | 12 240 m | [supply.md §2](supply.md#2-product-spec-and-bom) |
| Receive 12 240 m | `PN-2611-019` `receipt_done` | stock 12 240 m | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| Laminate, report 12 240 m | `SX-2611-026` | — | [supply.md §8.3](supply.md#83-execution) |
| Slit, report 12 000 m, capped by the ordered metres | `SX-2611-026` | two cards only, no cut | [supply.md §4](supply.md#4-route-and-step-matrix) |
| Quantity lock on the slit metres | `DH-2611-018` | `settlement_qty` 12 000 m | [flow.md §2.1](flow.md#21-quantity-lock) |
| Settlement | — | 216 000 000 + 7 500 000 + VAT = 241 380 000 | [money.md §1.4](money.md#14-settlement-after-the-quantity-lock) |
| Deliver 12 000 m | `PX-2611-031` | unit is metres | [flow.md §6](flow.md#6-deliveries) |

## 4. `single_film_pouch`

Bought plain by kilogram against the order, sent to silk, received back, delivered. No work order at all.

```
300 kg × 65 000      = 19 500 000
vat 8 %              =  1 560 000
order_total          = 21 060 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Deposit 11 000 000, half is 10 530 000 | `PT-2611-035` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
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

Stocked bulk product. Issued from stock, silk-printed, spout fitted, delivered. It has no order purchase.

```
5 000 pouch × 9 400  = 47 000 000
vat 8 %              =  3 760 000
order_total          = 50 760 000
```

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Deposit 26 000 000, half is 25 380 000 | `PT-2611-040` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
| Move 5 000 pouches to the print shop | stock ledger `transfer_out` | total on hand unchanged | [supply.md §6](supply.md#6-inventory) |
| Dispatch to the silk shop | `IN-2611-011` `sent` | the print job is the record lock for this order | [flow.md §1.1](flow.md#11-correction-after-submission) |
| Return 5 000 | `IN-2611-011` `closed` | payable opens on 5 000 | [supply.md §7.4](supply.md#74-payable) |
| Fit spout on 5 000 | `SX-2611-034` | spout is required, never skipped | [supply.md §8.4](supply.md#84-accessories) |
| Quantity lock on the booked 5 000 | `DH-2611-023` | `settlement_qty` 5 000 | [flow.md §2.1](flow.md#21-quantity-lock) |
| Deliver 5 000 | `PX-2611-044` | delivered, half paid → `full`, not `completed` | [flow.md §6](flow.md#6-deliveries) |

### 5.1 The stock-origin branch

Stock falls to zero, the warehouse reports it, and the company builds ahead of demand.

| Step | Document | Number | Rule |
| :--- | :--- | :--- | :--- |
| Warehouse reports the shortage | note | — | [flow.md §4.1](flow.md#41-two-origins) |
| Accountant buys material on a `stock` purchase order | `PO-2611-020` | no sales order | [supply.md §5.1](supply.md#51-two-origins) |
| QLSX creates a `stock` work order for 10 000 pouches | `SX-2611-040` | origin `stock`, no accessory card | [glossary.md §4](glossary.md#4-work-order-origins) |
| Work order finishes | — | 10 000 enter stock, no customer attached | [supply.md §8.5](supply.md#85-output-and-settlement) |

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
