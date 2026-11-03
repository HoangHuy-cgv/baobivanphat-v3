# ERPNext, and whether a cost center fits the blowing machine

Date: 2026-11-03. Research note for the operator. **This file is not a decision.** It records what the
official ERPNext documentation says, so the phase 2 model is chosen from evidence instead of habit.

Sources: <https://docs.frappe.io/erpnext/cost-center>, `/balance-sheet`, `/accounting-dimensions`,
`/period-closing-voucher`, `/company-setup`, `/bank-account`, `/warehouse`, `/journal-entry`,
`/inter-company-invoices`, `/inter-company-journal-entry`, `/consolidated-financial-statements`,
`/profit-and-loss-report`, `/how-transactions-affect-the-ledger`, and the shipped doctype definitions in
`frappe/erpnext`. All read 2026-11-03.

## 1. What the machine needs

Taken from the operator's statements on 2026-11-03:

- Its own revenue, its own costs, its own cash flow, its own stock. Independent of Vạn Phát.
- The machine buys its own resin, so the material is the machine's cost, not Vạn Phát's. Electricity, water
  and operator wages are its own cost too.
- Sales to Vạn Phát and to Tuệ Nhi at the same price, no markup.
- No separate legal identity. It is an internal arrangement.
- No bank account of its own. Every transaction runs through a Vạn Phát account, because Vạn Phát holds the
  money and collects and pays on the machine's behalf.
- Profit and loss split 50/50, settled at month end.

## 2. What a cost center can and cannot carry

| Requirement | Cost center | Source |
| :--- | :--- | :--- |
| Own revenue and costs, reported by segment | Yes | Cost Center: "an alternate structure, called the Cost Centers"; P&L filter includes Cost Center |
| Own profit and loss report | Yes | Profit and Loss Report lists Cost Center as a filter |
| Own stock quantity and valuation | **No** | Warehouse: "every Warehouse must belong to a specific company"; Stock Ledger tracks "by Item and Warehouse"; the Stock Ledger Entry doctype has no cost center field |
| Own cash or bank balance | **No** | Bank Account belongs to a Company; a Payment Entry carries one cost center at header level |
| Own balance sheet | **No** | Balance Sheet accepts the filter and then warns: "A segment report looks incomplete" because untagged entries are excluded |
| Own chart of accounts | No | Cost Center master holds a name, a parent, a group flag and a company |

Retained earnings can keep the segment split, but only through one option: Period Closing Voucher,
"Enable Book Cost Center Wise Profit/Loss".

## 3. What ERPNext says to use instead

> "Create separate Companies when entities maintain separate books or statutory registrations. Use
> branches, cost centers, accounting dimensions, or warehouses when the operation belongs to the same legal
> entity."

So the trigger the docs give is **separate books**, not only a separate legal registration. The machine keeps
its own books by agreement, which puts it on the company side of that line.

A separate company brings its own chart of accounts, bank accounts, warehouses and financial statements.
Trading between two companies needs a Customer and a Supplier record that represent the other company, and
settlement has a documented document pair:

> "The first company records the cash outflow and a receivable from the related company. The second company
> records the expense and an amount payable to the first company."

That is exactly the shape of Vạn Phát collecting and paying on the machine's behalf.

Two limits worth knowing. Consolidated statements exist but inter-company elimination is not performed. And
the invoice pair alone does not move stock, so an inter-company stock movement needs its own document.

## 4. The profit split is ours

The ERPNext documentation index holds no joint operation, profit sharing, or segment profit split document.
The documented mechanics are a Journal Entry, and for period close the Period Closing Voucher. A 50/50 split
therefore has to be computed by v3 and posted as a settlement entry. Borrow the shape, own the rule.

## 5. Conclusion

A cost center fails on three of the seven requirements at once, and they are the three that the machine
actually has: its own stock, its own cash position, and a balance sheet of its own. Everything a cost center
does cover is the accounting side of a segment that belongs to one legal entity, which is not this
arrangement.

Two of those three change shape once the facts are known. The machine has no bank account, so its cash
position is not a second bank ledger at all: it is the balance Vạn Phát holds for it, which is a due-to
balance and not a bank balance. Its stock, by contrast, cannot be folded into Vạn Phát's stock, because the
machine buys its own resin and that resin must not appear as Vạn Phát's inventory or in Vạn Phát's cost of
goods sold.

So the shape that fits is one accounting unit dimension, carried by stock movements, cash vouchers and
documents, plus a due-to balance against the machine as a party. That is exactly the piece ERPNext does not
have, since its cost center cannot hold stock. Borrowing ERPNext's shape stops here, and the note says so
rather than implying otherwise.

Two alternatives, and when each becomes right:

1. **A second company in the ERPNext sense** is correct the day the machine has its own legal identity, tax
   code, or bank account. Not before, because two companies bring two charts of accounts and inter-company
   invoices for a separation that does not exist yet.
2. **One `unit` dimension in one book** is correct now. The machine's cash position is derived from the
   vouchers tagged to its unit, never stored twice, and the 50/50 split is a settlement entry computed from
   that unit's profit.

## 6. Facts, now settled

- The machine buys its own resin. The material is the machine's cost.
- The machine has no legal identity of its own. It is an internal arrangement.
- The machine has no bank account. Every transaction runs through Vạn Phát, which holds the money and acts
  as treasurer, so the machine's cash position is a due-to balance rather than a second bank ledger.

What follows for v3: every stock movement, cash voucher and document carries a unit, and the inventory and
money modules must be designed with that column from the start. Adding it after real ledgers exist is a data
migration.

## 7. What other systems do with this exact shape

The established pattern is **branch accounting for a dependent unit**. The unit keeps its own books and opens
one reciprocal account for the head office, the Head Office Current Account; the head office mirrors it as a
Branch Current Account. Goods, cash and centrally paid expenses flow through that pair. At period end the
unit's profit and loss account is closed into the Head Office account, and the head office records the same
amount as branch profit. Vietnamese practice has the same mechanism in Thông tư 200: TK 136 Phải thu nội bộ
on the head office side, TK 336 Phải trả nội bộ on the unit side, and the two are offset at period end.

Two facts from that pattern matter here:

- The head office account is **the unit's capital**, not a settlement account. After the transfer the unit
  keeps its stock, its debtors and its cash, and the account equals its net worth.
- No source describes a unit whose head office account is cleared to nil every month. Zeroing the whole
  balance would wipe the value of stock that has not been sold yet.

Vendor support for a division with its own profit and loss and its own stock inside one legal entity exists in
SAP (profit center plus plant, "companies within the company"), NetSuite (location that can be stocked, with
segment reporting), Dynamics 365 (dimensions, with an explicit warning that a dimension is not a legal entity)
and Odoo (branches sharing the parent chart of accounts). None of them documents a head office current
account inside one entity, and none documents a monthly return to zero.

Period-end allocation by percentage is documented in all four: SAP assessment and distribution cycles, which
state outright that they can allocate revenue as well as cost; Dynamics ledger allocation rules with a fixed
percentage method; NetSuite allocation schedules, documented as expense allocation; Odoo analytic
distribution, which splits a line by percentage but does not move a balance.

IFRS 11 is the one standard that speaks to two parties sharing a non-entity operation: an arrangement not
structured through a separate vehicle is a joint operation, and each operator recognises its own share of the
revenue, expenses, assets and liabilities rather than a share of profit. It applies only where there is joint
control, so it is a question for whoever prepares statutory statements, not a blocker for this model.

## 8. The shape that is simplest to run

1. The machine is a dependent unit with one internal account against Vạn Phát. Its stock and its receipts and
   payments all sit under that unit.
2. At month end, one settlement document reads the unit's result for the month and posts it in two equal
   halves, to Vạn Phát and to Tuệ Nhi. A profit credits both; a loss is covered by both, so the same document
   works with the sign flipped.
3. After the settlement the unit's **result account** is zero. Its internal account is not zero, because it
   still holds the resin and the finished goods on hand. That is the only reading of "zero balance" that
   survives the fact that the machine keeps its own stock.

One document a month, one rule for profit and loss, and a check that fails when the unit's result account is
not zero after settlement.
