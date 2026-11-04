# Backlog

Open work only. Done work lives in git. No business question is open.

## 1. Agent work (no operator answer)

| # | Item | Done when |
| :--- | :--- | :--- |
| C7 | The print tool master: a customer's tool with a last known place, and no stock document | Five locations from [glossary.md §12](business/glossary.md#12-locations); a move rewrites only the last known place and writes one change-log row; no stock document exists for a tool. The charge to the order stays out of this row because `sales` has no table yet, and a decision row says so. `catalog.md §5` owns the screen; one spec whose title names the new acceptance rows |

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database. The mapping script must be rewritten against the partner shape first, because the customer and supplier masters became one `partner` record |

## 3. Phase 2, decide before money and inventory land

| # | Item | Blocking question |
| :--- | :--- | :--- |
| M1 | Blowing machine as an accounting unit | Decided, and it is not a cost center. [erpnext-cost-center-2026-11-03.md](tech/erpnext-cost-center-2026-11-03.md) audits the official ERPNext docs: a cost center carries revenue and cost but never stock, cash, or a balance sheet. The machine buys its own resin, has no legal identity and no bank account, and Vạn Phát holds its money, so the shape is one `unit` value on every stock movement, cash voucher and document, plus a due-to balance against the machine. Rows `v3-machine-is-independent-unit-2026-11-03` and `v3-unit-dimension-not-cost-center-2026-11-03`. Remaining work: build the column into `money` and `inventory` from their first migration, and build the month-end settlement that computes the unit profit and posts the 50/50 split. A second company replaces this only if the machine gains a legal identity or a bank account |
