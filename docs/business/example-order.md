# Worked example: one order, draft to settled

The acceptance script. If a build cannot reproduce this table, one of the rules it names is broken.

Numbers are realistic but invented. Names are placeholders.

## 1. The order

| Field | Value |
| :--- | :--- |
| Customer | An Nhiên Foods, `KH-00007`, `prepaid` |
| Order | `DH-2611-003`, brand `An Nhiên` |
| Line | `SP-00042`, `laminated_pouch`, route `in_house` |
| Pouch | `stand_up_pouch`, seal `back_center`, closure `zipper`, no extra feature |
| Dimensions | 200 × 130 × 60 bottom, 120 µm |
| Line quantity | 4 000 `piece` at 12 500 per piece |
| Cut pitch | 200 mm · lanes 2 |
| Print | `rotogravure`, order type `new_print`, design file attached |
| Cylinder | `TRUC-00031`, 4 colours, 4 pieces at 1 200 000 each |

```
goods      = 4 000 × 12 500        = 50 000 000
cylinder   = 4 × 1 200 000         =  4 800 000
subtotal                            = 54 800 000
vat 8 %                             =  4 384 000
order_total                         = 59 184 000
```

## 2. Steps

| # | Actor | Action | Document and state | Numbers | Rule proven |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | sales | Create the order, no product code yet, no price on the line | `DH-2611-003` `draft` | — | [flow.md §1](flow.md#1-sales-order) |
| 2 | director | Enter the line price and the cylinder | `draft` | line 12 500, cylinder 1 200 000 | [roles.md §2](roles.md#2-matrix) |
| 3 | director | Confirm the order | `sale` | `order_total` 59 184 000 | [flow.md §1](flow.md#1-sales-order) |
| 4 | accountant | Receive 30 000 000, FIFO onto the oldest eligible order, here this one | `PT-2611-005`, kind `receive`, origin `manual` | `order_paid` 30 000 000, wallet 0 | [money.md §1.2](money.md#12-allocation) |
| 5 | app | Prepaid block check: 30 000 000 ≥ half of 59 184 000 | — | 29 592 000 needed, passes | [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-block) |
| 6 | accountant | Order purchase for printed film, 450 m at 18 000 | `PO-2611-002` `order`, `ordered` | 8 100 000 ex-VAT | [supply.md §5.1](supply.md#51-two-origins) |
| 7 | app | The purchase order locks the record for Sales | — | — | [flow.md §1.1](flow.md#11-record-lock) |
| 8 | warehouse | Receive 450 m | `PN-2611-004` `receipt_done` | stock +450 m, PO `received` | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| 9 | qlsx | Create a work order for the line and this receipt batch | `SX-2611-009` `sales` origin, `draft` | skip set frozen | [supply.md §8.1](supply.md#81-unit-of-work) |
| 10 | app | Reserve material for 420 m of BOM need | `SX-2611-009` `ready` | reserved 420 m of 450 on hand | [flow.md §4.2](flow.md#42-states) |
| 11 | worker | Laminate, report 448 m good | job card `laminate` `finished` | on-hand drops 420 m, reserved cleared | [supply.md §8.3](supply.md#83-execution) |
| 12 | worker | Slit, report 440 m | job card `slit` `finished` | capped by 448 | [flow.md §4.3](flow.md#43-steps) |
| 13 | app | Cut target from the slit metres | — | `440 × 1000 ÷ 200 × 2 = 4 400` bags | [supply.md §8.2](supply.md#82-target-and-cut-pitch) |
| 14 | worker | Cut, report 4 180 good | job card `cut` `finished` | waste 220, internal only | [supply.md §8.2](supply.md#82-target-and-cut-pitch) |
| 15 | accountant | Quantity lock on 4 180 | `DH-2611-003` still `sale` | `settlement_qty` 4 180 | [flow.md §2.1](flow.md#21-quantity-lock) |
| 16 | app | Settlement | — | `52 250 000 + 4 800 000 + VAT = 61 614 000` | [money.md §1.4](money.md#14-settlement-after-the-quantity-lock) |
| 17 | accountant | Receive the difference 31 614 000, allocate to the order | `PT-2611-009`, kind `receive` | `order_paid` 61 614 000, due 0 | [money.md §1.4](money.md#14-settlement-after-the-quantity-lock) |
| 18 | worker | Fit the spout | job card `fit_spout` `finished` | 4 180 | [supply.md §8.4](supply.md#84-accessories) |
| 19 | sales | Deliver 2 000 with one photo | `PX-2611-006` `delivery_done` | delivered 2 000 | [flow.md §6](flow.md#6-deliveries) |
| 20 | sales | Deliver 2 180 with one photo | `PX-2611-011` `delivery_done` | delivered 4 180, order `full` | [flow.md §6](flow.md#6-deliveries) |
| 21 | app | Receivable | — | 0 | [money.md §1.1](money.md#11-one-wallet) |

## 3. What each run must reject

A build that accepts any of these is wrong.

| Attempt | Expected |
| :--- | :--- |
| Sales edits the order after step 6 | rejected; Admin, Director, or workshop manager may, with a reason |
| A work order starts before full reservation | rejected, stays `waiting_materials` |
| Cut reports 4 500 from 440 m slit | rejected, output cannot exceed input |
| Delivery of 4 300 bags | rejected, cannot exceed produced 4 180 |
| Delivery with zero photos | rejected, `delivery_done` needs one |
| Second receipt on the same line beyond 450 m | rejected, over-receipt is blocked |
| A stock movement that would make on-hand negative | rejected |
| A wallet balance below zero | rejected |

## 4. Second branch: a short delivery

If the spout step damaged 30 bags, delivery would settle at 4 150.

```
delivered_goods = 4 150 × 12 500 = 51 875 000
delivered_total = 51 875 000 × 1,08 = 56 025 000
cylinder_charge = 4 800 000 × 1,08   =  5 184 000
refund          = 61 614 000 − 56 025 000 − 5 184 000 = 405 000
```

The refund returns to the wallet first. The accountant may pay it out with a voucher the Director
approves. The cylinder stays charged and the customer keeps it.

Proven by [money.md §3.1](money.md#31-short-delivery).
