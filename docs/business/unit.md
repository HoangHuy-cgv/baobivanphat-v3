# Accounting unit: the blowing machine

Owns the unit rules. Sales, purchase, inventory, and money build against this file and link it. No other file states these rules twice.

Names live in [glossary.md §22](glossary.md#22-accounting-unit).

## 1. The unit dimension (`Accounting Dimension`)

Following ERPNext's Accounting Dimension principle, every `stock_ledger_entry`, every `cash_voucher`, and every operational document (`sales_order`, `purchase_order`, `receipt`, `delivery`, `work_order`, `print_job`) carries one `unit`: `van_phat` or `blowing_machine`.

- The machine buys its own resin, so resin is tagged to `blowing_machine` and is the machine's cost.
- The machine sells film to Vạn Phát and to Tuệ Nhi at the same price with no markup. That revenue is the machine's revenue.
- Electricity, water, operator wages, and any agreed overhead for the machine are entered by the accountant as vouchers/documents tagged to `blowing_machine`, with no automatic allocation formula.
- The machine has no separate legal identity and no separate bank account. Every receipt and payment runs through a Vạn Phát account (`sacom`, `acb`, `vietcom`, `cash`), and the machine's cash position and monthly result are derived directly from the documents and vouchers tagged to `unit = blowing_machine`. There is no separate `internal_account` (TK 136/336) balance sheet table.

## 2. Monthly result and 50/50 settlement

The monthly report computes `unit_result` (Revenue minus Cost for `unit = blowing_machine`) for the month:

- Revenue minus cost is the `unit_result` for the month.
- The accountant settles the monthly result in two equal halves (50% Vạn Phát, 50% Tuệ Nhi; Vạn Phát takes any odd đồng) using standard `PT` / `PC` cash vouchers tagged to `blowing_machine`. There is no separate `QT` settlement document type.
- Machine stock (`stock_ledger_entry` with `unit = blowing_machine`) remains in inventory across month-end settlements.
