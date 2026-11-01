# Open questions

Only what is still unanswered. Everything else moved to `decisions.tsv`.

## Money

**Q19. Where does the receiving bank account live?**

A money-in voucher records the account it landed in: `sacom`, `acb`, `vietcom`, or `cash`. The question is
whether that is:

a) **a note chosen on every voucher** — the accountant picks it each time, because a customer may transfer
   from a different bank; or
b) **an attribute of the customer** — customer A always pays into Sacombank, customer B into ACB, and the
   voucher fills it in automatically.

Today the docs say (a). If the factory always sees the same bank per customer, (b) is one field and one
automatic fill.

*Changes `money.md` §4 and `glossary.md` §10.*
