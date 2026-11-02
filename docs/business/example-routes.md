# Numbers behind the six flows

`example-order.md` is the acceptance script. This file is not one: it holds the numbers for the other five
flows, one set per row of the [route and step matrix](supply.md#4-route-and-step-matrix), plus the
stock-replenishment branch in §5.1, which has no row of its own. A diagram can be drawn and an order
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
| Deposit 125 000 000, required 124 740 000 | `PT-2611-030` | passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) |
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
