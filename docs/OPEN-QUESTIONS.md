# Open questions

Business questions that still block a doc section. Numbers are kept from the first list so existing
references stay valid; answered questions are gone, leaving gaps on purpose.

Answered so far are in `decisions.tsv`. Do not re-open one without a new row.

## A. Sales order

**Q1. A draft hides 15 days after every goods line has a price.** What if one line never gets a price?
a) never hidden · b) hidden after 15 days regardless · c) hidden after 30 days with no activity
*Changes `flow.md` §1.*

**Q2. Who sets `sent_at`** — pressing "gửi báo giá", exporting the file, or something else?
*Changes `flow.md` §1.*

**Q3. A rejection note: which roles may write it, and does a rejected draft still auto-hide?**
*Changes `flow.md` §1 and `roles.md` §2.*

**Q5. Can a confirmed order change its payment mode** when the customer's mode changed afterwards?
*Changes `money.md` §1.3.*

## B. Purchase

**Q6. Supplier return shape.** Which fields, which document code prefix, who confirms it, and does it
need Director approval?
*Changes `supply.md` §5.4, `glossary.md` §15.*

**Q7. Do suppliers ever ship more than ordered?** Over-receipt is blocked today. If it happens, is the
excess a new line, an adjustment, or returned at once?
*Changes `supply.md` §5.4.*

**Q8. A stock purchase of accessories:** does the line point at a stock item only, or also name the
product it is bought for?
*Changes `supply.md` §5.1.*

## C. Production and claim

**Q10. Does a claim expire?** If a worker claims a card and walks away, does it return to the queue, or
does the manager release it manually?
*Changes `supply.md` §8.7, `roles.md` §4.*

**Q11. Who may reassign a claimed card** — workshop manager, technician, or Director?
*Changes `roles.md` §2.*

**Q12. Can a technician and a worker claim the same card**, or exactly one person per card?
*Changes `roles.md` §2.*

**Q13. Is a worker's report immediate**, or approved by the workshop manager first?
*Changes `supply.md` §8.3.*

**Q14. Who may correct a report, and does the worker see the correction?**
*Changes `roles.md` §2 and §4.*

## D. Delivery

**Q16. Proof photo: one per delivery or one per line?** And how long are they kept?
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

**Q22. Does the VAT rate ever differ per line** — 8 % on goods, 10 % on a service? Today one rate per
document.
*Changes `money.md` §6.*

**Q23. Who sets the invoice flag, and at what moment?** Does it block anything?
*Changes `money.md` §7.*

**Q24. Rounding:** always on the document total, or does any case round per line first?
*Changes `money.md` §6.*

## F. Roles and phone

**Q25. What is on the worker's screen when reporting** — target quantity, previous step's output, today's
total, or only the box to type a number?
*Changes `supply.md` §8.7.*

**Q26. Notification shape:** one Zalo or Telegram group per workshop, or a private message per worker?
Who else sees it?
*Changes `supply.md` §8.7.*

**Q27. Is there a real Admin user** besides the operator, or is Admin a break-glass account?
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

**Q33. One real order, end to end.** Numbers may be fake. It replaces the invented example as the
acceptance script.
*Changes `docs/FEATURES.md` and gives Bin a target.*
