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
- Raw material bought by Vạn Phát and supplied to it. Electricity, water and operator wages are its own cost.
- Sales to Vạn Phát and to Tuệ Nhi at the same price, no markup.
- Vạn Phát collects and pays on its behalf. The money is still the machine's; Vạn Phát performs the
  transactions so two cash flows do not have to be kept apart.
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
actually has: its own stock, its own cash, and a balance sheet of its own. Everything a cost center does
cover is the accounting side of a segment that belongs to one legal entity, which is not this arrangement.

The two shapes that can carry the arrangement:

1. **Two books, one app.** Every ledger, stock and cash row carries a book. Parties belong to a book.
   Vạn Phát acts as treasurer through an inter-book due-to and due-from pair, which mirrors the ERPNext
   inter-company journal entry. A month-end settlement document computes the machine profit and posts the
   50/50 split.
2. **Two companies in the ERPNext sense**, if the machine ever needs its own statutory books, tax identity,
   or bank account of its own.

They differ only in how much of the outside world the machine must answer to. Both keep the machine's stock
and cash separate, which a cost center can never do.

## 6. Facts still missing

- Is the resin Vạn Phát supplies charged to the machine at cost, or is it a free input? The answer decides
  whose cost the material is and therefore whose profit changes.
- Does the machine have a legal identity of its own, a household business for example, or is it purely an
  internal arrangement?
- Does the machine keep its own bank account, or is every payment executed from a Vạn Phát account? The
  second case still works, because the treasurer relationship is a due-to balance, not a shared account.
