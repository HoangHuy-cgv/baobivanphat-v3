# Open questions

Business questions that block a section of the docs. Each one names the doc it changes and the choices.
An answer becomes a row in `decisions.tsv` and the doc is edited in the same change.

Answered on 2026-11-01: the ten questions about post-lock edits, over-delivery, scrap, stock work order
size, BOM units, print statements, worker queue, offline, late cancellation, and rework material. They are
in `decisions.tsv`, not here.

## A. Sales order

**Q1. A draft is hidden 15 days after every goods line has a price.** What if one line never gets a price?
*Changes `flow.md` §1.*
a) never hidden · b) hidden after 15 days regardless · c) hidden after 30 days with no activity

**Q2. Who sets `sent_at`?** Pressing "gửi báo giá", exporting the file, or something else?
*Changes `flow.md` §1.*

**Q3. A rejection note — which roles may write it, and does a rejected draft still auto-hide?**
*Changes `flow.md` §1 and `roles.md` §2.*

**Q4. One order carries one brand.** If a customer orders two brands in one phone call, must that be two
orders? Confirm, because it changes the new-order screen.
*Changes `flow.md` §1 and `glossary.md` §11.*

**Q5. Can a confirmed order change its payment mode** when the customer's mode changed afterwards?
Today the mode is snapshotted at creation with no override.
*Changes `money.md` §1.3.*

## B. Purchase and return

**Q6. Supplier return shape.** Which fields, which document code prefix (`PN`, `PT`, or a new one), who
confirms it, and does it need Director approval?
*Changes `supply.md` §5.4, `glossary.md` §15.*

**Q7. Over-receipt is blocked.** Do suppliers ever ship more than ordered? If yes, how is the excess
recorded — a new line, an adjustment, or a return at once?
*Changes `supply.md` §5.4.*

**Q8. A stock purchase buys accessories.** Does the line point at a stock item only, or does it also name
the product it is bought for?
*Changes `supply.md` §5.1.*

**Q9. Can one purchase line be received in three deliveries?** Today partial receipt keeps the line open.
Confirm that three partial receipts on one line is normal.
*Changes `supply.md` §5.4.*

## C. Production and claim

**Q10. Does a claim expire?** If a worker claims a card and walks away, does it return to the queue after
a time, or does the manager release it manually?
*Changes `supply.md` §8.7, `roles.md` §4.*

**Q11. Who may reassign a claimed card** — workshop manager, technician, or Director?
*Changes `roles.md` §2.*

**Q12. Can a technician and a worker claim the same card**, or is a card claimed by exactly one person?
*Changes `roles.md` §2.*

**Q13. Is a worker's report immediate**, or does the workshop manager approve it before it counts?
Today the report counts at once and the manager may correct it afterwards.
*Changes `supply.md` §8.3.*

**Q14. Who may correct a report, and is the correction visible to the worker?**
*Changes `roles.md` §2 and §4.*

**Q15. Material reservation conflict.** If two work orders need the same plain film, who wins — the one
created first, or the one that starts first?
*Changes `supply.md` §5.3.*

## D. Delivery

**Q16. Proof photo — one per delivery or one per line?** And how long are they kept?
*Changes `flow.md` §6.*

**Q17. Can Sales confirm a delivery remotely**, without the warehouse at the gate?
*Changes `roles.md` §2.*

**Q18. Does a delivery need the receiver's name** written on the document?
*Changes `flow.md` §6.*

## E. Money

**Q19. Can one customer pay into different bank accounts for different orders**, or is the account a
customer-level setting?
*Changes `money.md` §4.*

**Q20. Can Admin approve a cash refund**, or is Director the only approver?
*Changes `roles.md` §2.*

**Q21. After delivery, can an overpayment still be moved to another order**, or must it be refunded?
*Changes `money.md` §1.2.*

**Q22. Does the VAT rate ever differ per line** — for example 8 % on goods and 10 % on a service? Today
one rate per document.
*Changes `money.md` §6.*

**Q23. Who sets the invoice flag, and at what moment?** Does it block anything?
*Changes `money.md` §7.*

**Q24. Rounding.** Is it always "round to nearest đồng on the document total", or does any case round per
line first?
*Changes `money.md` §6.*

## F. Roles and phone

**Q25. What is on the worker's screen when reporting?** Target quantity, previous step's output, today's
total, or only the box to type a number?
*Changes `supply.md` §8.7.*

**Q26. Notification channel shape.** One Zalo or Telegram group per workshop, or a private message per
worker? Who else sees the message?
*Changes `supply.md` §8.7.*

**Q27. Is there a real Admin user** besides the operator, or is Admin only a break-glass account?
*Changes `roles.md` §1.*

## G. The five open columns

**Q28. `bom_json`** — one JSON column on the product, or a child table with one row per material?
*Changes `docs/migration/v2-columns.tsv`, `supply.md` §2.*

**Q29. `price_vnd`** — one default selling price per product, or a price per customer?
*Changes `supply.md` §2.*

**Q30. `print_price_vnd`** — a price per product, or a price per print shop?
*Changes `supply.md` §2.*

**Q31. `tax_code`** — store buyer and supplier tax code now, or when the accounting module arrives?
*Changes `POLICY.md` §5.2.*

**Q32. `design_file`** — which states, and who may attach a file before a purchase or a silk dispatch?
*Changes `supply.md` §3.*

## H. Acceptance

**Q33. One real order, end to end.** Give a single order — numbers may be fake — from draft to settlement:
customer, lines, quantities, prices, receipts, work orders, deliveries, money. It becomes the acceptance
script for the first working build.
*Changes `docs/FEATURES.md` and gives Bin a target.*

## I. Raised by the logic audit

See [AUDIT-2026-11-01.md](AUDIT-2026-11-01.md) for how each was found.

**Q34. The prepaid block stops a work order but not a purchase order.** Material can be bought with no
deposit. Should the order purchase be blocked too, or is buying ahead of the deposit a normal risk?
*Changes `money.md` §1.3.*

**Q35. Is a pouch receipt a "batch"** in the same sense as a film receipt, for the one-work-order-per-batch
rule?
*Changes `supply.md` §8.1.*

**Q36. Is a quantity lock recorded for `trading` and `combine`,** where the booked quantity already equals
the ordered quantity and the lock changes no amount?
*Changes `flow.md` §2.1.*

**Q37. `laminated_roll` settles on slit metres, which may exceed the ordered metres.** Is there any cap on
that excess, or is the accountant's confirmation enough?
*Changes `money.md` §1.4.*

**Q38. The 5 kg written off at the print shop** came out of the customer's 300 kg. Is that loss charged to
the customer through the refund formula, or absorbed by the company?
*Changes `money.md` §3.1.*

**Q39. The quantity lock is a no-op for four of six flows.** Confirm that is intended and not a missing
rule.
*Changes `flow.md` §2.1.*

**Q40. Where does the observed 20 % over-delivery come from?** Cut output is fixed by slit metres, so the
overrun must come either from buying more material or from a counting variance. The two need different
rules.
*Changes `supply.md` §5.3 and `flow.md` §6.*

**Q41. A cylinder carries a `paid` flag and is also charged inside the order total.** When the customer
pays through the order, does the flag set itself, or does someone set it by hand?
*Changes `money.md` §1.3.*
