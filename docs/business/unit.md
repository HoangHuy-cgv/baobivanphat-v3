# Accounting unit: the blowing machine

Owns the unit rules. Sales, purchase, inventory, and money build against this file and link it. No other file states these rules twice.

History lives in [decisions.tsv](../decisions.tsv): `v3-machine-is-independent-unit-2026-11-03`, `v3-unit-dimension-not-cost-center-2026-11-03`, `v3-machine-result-split-monthly-2026-11-03`, `v3-unit-settlement-one-document-2026-11-03`, `v3-settlement-prefix-qt-2026-11-03`, `v3-settlement-odd-dong-2026-11-03`, `v3-settlement-accountant-only-2026-11-03`, `v3-settlement-vat-split-2026-11-03`. ERPNext cost center research is evidence and owns no rule. Names live in [glossary.md §22](glossary.md#22-accounting-unit).

## 1. The unit dimension

Every `stock_ledger_entry`, every `cash_voucher`, and every document carries exactly one `unit`: a `sales_order`, a `purchase_order`, a `receipt`, a `delivery`, a `work_order`, and a `print_job` all carry one. The two values are `van_phat` and `blowing_machine`.

- The machine buys its own resin, so resin is the machine cost, never Vạn Phát inventory and never Vạn Phát cost of goods.
- The machine sells to Vạn Phát and to Tuệ Nhi at the same price with no markup. That revenue is the machine revenue.
- Electricity, water, and operator wages are the machine cost.
- The machine cost is complete like a company cost. Direct cost plus premises, management, and depreciation that serve the machine. The accountant enters that overhead as a cost on the machine, one row or voucher tagged to the `unit`, with no automatic allocation formula.
- The machine has no legal identity and no bank account. Every receipt and payment runs through a Vạn Phát account, because Vạn Phát holds the money and collects and pays on the machine behalf. The machine cash position is derived from the vouchers tagged to its `unit` and is never stored twice.

What this shape is not: not a cost center, because a cost center carries revenue and cost but never stock, cash, or a balance sheet; not a second company, which becomes right only if the machine gains a legal identity, a tax code, or a bank account; not a fifty percent split of every transaction at entry, which would leave the machine with no result of its own.

## 2. The internal account

The machine is a dependent unit with one `internal_account` against Vạn Phát. Vietnamese practice names the pair once, here: TK 336 Phải trả nội bộ on the unit side, mirrored by TK 136 Phải thu nội bộ on the host side. The rest of this file calls it the internal account.

The internal account is the machine net worth held inside the Vạn Phát books: its stock, its debtors, and the cash Vạn Phát holds for it. Settlement never zeroes it, because the machine keeps its own stock and zeroing would wipe unsold stock. The operator withdrew the earlier requirement that the whole balance return to zero.

## 3. Monthly result and settlement

Following ERPNext's Accounting Dimension principle, the monthly report computes `unit_result` (Revenue minus Cost for `unit = blowing_machine`) for the month.

- Revenue minus cost is the `unit_result` for the month.
- The accountant settles the monthly result in two halves (50% Vạn Phát, 50% Tuệ Nhi; Vạn Phát takes any odd đồng) using standard `PT` / `PC` cash vouchers tagged to the unit. There is no separate `QT` settlement document type.
- The internal account is not zeroed because the machine keeps its own stock.
