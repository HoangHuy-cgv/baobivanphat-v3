# Open questions

**Nothing here is a rule.** Each line is a proposal awaiting the operator. Do not implement a proposal
until it appears as a row in `decisions.tsv`.

Technical questions are not here. They are Bin's: see `BACKLOG.md` § 1.

## Sales

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q1 | A draft hides 15 days after every line is priced. What if a line never gets a price? | Hide 15 days after the draft was sent, regardless of price |
| Q3 | Who may write a rejection note, and does a rejected draft still auto-hide? | Sales, workshop manager, accountant; it still hides |
| Q5 | Can a confirmed order change its payment mode after the customer changes? | No. Cancel and amend |

## Purchase

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q6 | Supplier return shape: fields, code prefix, who confirms, approval? | Reuse the receipt screen; prefix `PT`; warehouse confirms; no Director step |
| Q7 | Do suppliers ever ship more than ordered? | Blocked as today. Any excess is refused at the gate |

## Production and claim

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q10 | Does a claim expire? | No timeout. The workshop manager releases it |
| Q11 | Who may reassign a claimed card? | Workshop manager only |
| Q12 | Can two people claim one card? | No. One claimer per card |
| Q14 | Who may correct a report, and does the worker see it? | Workshop manager; the correction is visible to the worker |

## Delivery

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q16 | Proof photo per delivery or per line, and for how long? | One per delivery; kept with the delivery, never deleted |
| Q18 | Does a delivery need the receiver's name? | Optional free text on the delivery |

## Money

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q19 | Can one customer pay into different bank accounts per order? | No. The account is a note on each voucher |
| Q21 | After delivery, can an overpayment move to another order? | No. Before delivery only; after it, refund |
| Q22 | Does the VAT rate ever differ per line? | No. One rate per document |
| Q23 | Who sets the invoice flag, and when? | The accountant, at any time; it blocks nothing |

## Roles and phone

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q25 | What is on the worker's screen when reporting? | Previous step output, this card's target, and one number box |
| Q26 | Notification shape: group or private? | One group per workshop; the manager sees the same message |
| Q27 | Is there a real Admin user besides the operator? | No. Admin is a break-glass account |

## Catalog

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q29 | `price_vnd`: one price per product, or per customer? | One default price per product |
| Q30 | `print_price_vnd`: per product or per print shop? | Per print shop, per job line |
| Q31 | Store `tax_code` now or later? | Now, on customer and supplier |
| Q32 | `design_file` states and who may attach? | `none`, `new`, `reprint`, `reprint_edit`; accountant and QLSX attach |

## Acceptance

| # | Question | Proposed answer |
| :--- | :--- | :--- |
| Q33 | One real order, end to end | Replaces the invented example when available. Not blocking |
