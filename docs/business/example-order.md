# Worked example: one order, draft to settled

The acceptance script. If a build cannot reproduce this table, one of the rules it names is broken.

Prices and quantities match the factory's real ranges. Names are placeholders.

## 1. The order

| Field | Value |
| :--- | :--- |
| Customer | An Nhiên Foods, `DT-00007`, `prepaid` |
| Order | `DH-2611-003`, brand `An Nhiên` |
| Line | `SP-00042`, `laminated_pouch`, route `in_house` |
| Pouch | `stand_up_pouch`, seal `back_center`, closure `spout` |
| Dimensions | 200 × 130 × 60 bottom, 120 µm |
| Line quantity | 40 000 `piece` at 5 000 per piece |
| Cut pitch | 200 mm · lanes 2 |
| Print | `rotogravure`, order type `new_print`, design file attached |
| Print tool | `G4010806`, 4 cylinders, one per colour, at 2 500 000 each |

```
goods      = 40 000 × 5 000       = 200 000 000
tool       = 4 × 2 500 000        =  10 000 000
subtotal                           = 210 000 000
vat 8 %                            =  16 800 000
order_total                        = 226 800 000
```

## 2. Steps

| # | Actor | Action | Document and state | Numbers | Rule proven |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | sales | Create the order, no product code, no price | `DH-2611-003` `draft` | — | [flow.md §1](flow.md#1-sales-order) |
| 2 | director | Enter the line price and the print tool | `draft` | 5 000 per piece, 2 500 000 per tool | [roles.md §2](roles.md#2-matrix) |
| 3 | director | Confirm the order | `sale` | `order_total` 226 800 000 | [flow.md §1](flow.md#1-sales-order) |
| 4 | accountant | Receive 120 000 000 on this order (`cash_voucher_line`) | `PT-2611-005` `posted`, kind `receive` | `order_paid` 120 000 000 | [money.md §1.1](money.md#11-order-payment-and-references-payment-entry-shape) |
| 5 | app | Gate 1: `order_paid > 0` (120 000 000 ≥ suggested deposit 118 800 000) | — | half the goods 108 000 000 + the whole tool 10 800 000 | [money.md §1.2](money.md#12-payment-mode-and-the-two-prepaid-gates) |
| 6 | accountant | Order purchase of printed film, BOM need 4 000 m plus 2 %, at 16 000 | `PO-2611-002` `order`, `ordered` | 4 080 m, 65 280 000 ex-VAT | [supply.md §5.1](supply.md#51-two-origins) |
| 7 | app | The purchase order locks the record for Tier 1 edits | — | — | [flow.md §1.1](flow.md#11-correction-after-submission) |
| 8 | warehouse | Count and draft the receipt for 4 080 m | `PN-2611-004` `receipt_draft` | no stock yet, no payable | [flow.md §3](flow.md#3-receipts) |
| 9 | accountant | Post the receipt | `PN-2611-004` `receipt_done` | stock +4 080 m, PO `received`, payable opens | [supply.md §5.4](supply.md#54-receiving-and-returns) |
| 10 | qlsx | Work order for the line, once the film is in stock | `SX-2611-009` `sales` origin, `draft` | skip set frozen | [supply.md §8.1](supply.md#81-unit-of-work) |
| 11 | qlsx | Submit the work order; material is issued | `SX-2611-009` `ready` | stock −4 080 m | [flow.md §4.2](flow.md#42-states) |
| 12 | technician | Laminate, report 8 120 m at the finished width | job card `laminate` `finished` | 4 080 m raw in, two lanes, 40 m lost | [supply.md §8.3](supply.md#83-execution) |
| 13 | app | Cut target from the finished metres | — | `8 120 × 1000 ÷ 200 = 40 600` bags | [supply.md §8.2](supply.md#82-target-width-and-cut-pitch) |
| 14 | technician | Cut, report 40 400 good; at the end of the run weigh 3,4 kg of scrap | job card `cut` `finished`; `scrap_in` 3,4 kg | waste 200 = 0,49 % of 40 600 | [supply.md §8.8](supply.md#88-waste-and-scrap) |
| 15 | app | Automatic settlement on `produced = 40 400` | `DH-2611-003` still `sale` | `settlement_qty` 40 400, `settlement_total` `202 000 000 + 10 000 000 + VAT = 228 960 000`, `order_receivable` 108 960 000 | [flow.md §2.1](flow.md#21-three-independent-processes-and-automatic-production-driven-settlement), [money.md §1.3](money.md#13-automatic-production-driven-settlement) |
| 16 | accountant | Receive the difference 108 960 000 on this order | `PT-2611-009` `posted`, kind `receive` | `order_paid` 228 960 000, `order_receivable` 0 (passes Gate 2) | [money.md §1.2](money.md#12-payment-mode-and-the-two-prepaid-gates) |
| 17 | technician | Fit the spout | job card `fit_spout` `finished` | 40 400 | [supply.md §8.4](supply.md#84-accessories) |
| 18 | sales | Deliver 25 000 with one photo | `PX-2611-006` `delivery_done` | delivered 25 000 | [flow.md §6](flow.md#6-deliveries) |
| 19 | sales | Deliver 15 400 with one photo; the accountant confirms the 400 over the order | `PX-2611-011` `delivery_done` | delivered 40 400, paid in full → `completed` | [flow.md §6](flow.md#6-deliveries) |
| 20 | app | Receivable | — | 0 | [money.md §1.1](money.md#11-order-payment-and-references-payment-entry-shape) |

## 3. What each run must reject

A build that accepts any of these is wrong.

| Attempt | Expected |
| :--- | :--- |
| Anyone updates items after step 6 | rejected (`line_locked_by_child`) |
| Cancelling the order with live children | rejected, the children are listed first |
| Submitting a work order with stock that cannot cover the issue | rejected, the order stays `draft` |
| Cut reports 41 000 from 8 120 m finished | rejected, output cannot exceed input |
| Delivery of 48 500 bags | rejected, cannot exceed produced 40 400 |
| Delivery with zero photos | rejected, `delivery_done` needs one |
| Second receipt beyond 4 080 m on this line | rejected, over-receipt is blocked |
| A stock movement that would make on-hand negative | rejected |
| Allocating more than the voucher's `amount` on `cash_voucher_line` | rejected |
| Total production waste above 2 % | flagged, above the allowance |
| A scrap sale above the scrap on hand | rejected, stock cannot go negative |
| A scrap row with no machine step | rejected, scrap comes from the end of a run |

## 4. Second branch: accessory loss and overpayment refund

If the spout step damaged 30 bags (reporting 40 370 good output), `produced` updates automatically to 40 370 and the order settles at 40 370:

```
settled_goods   = 40 370 × 5 000  = 201 850 000
settled_total   = (201 850 000 + 10 000 000) × 1,08 = 228 798 000
refund_excess   = 228 960 000 − 228 798 000 = 162 000
```

The accountant creates a `pay` cash voucher (`PC-YYMM-NNN`, category `customer_refund`) for 162 000 linked to the order (`draft`), and the Director approves it (`posted`). The print tool stays charged and the customer keeps it.

Proven by [money.md §3](money.md#3-refunds-and-overpayments).
