# Backlog

Open work only. Done work lives in git. No business question is open.

## 1. Agent work (no operator answer)

| # | Item | Done when |
| :--- | :--- | :--- |
| C3 phase 2 | The product master on the `catalog` screen: list, create, edit, the derived `lanes` and accessory steps, and every refusal the model can raise | A browser run **signed in as a seeded workshop manager** creates one product per group, sees the derived values, and hits rows **49a and 50 to 62** of [example-routes.md §7](business/example-routes.md#7-side-flow-acceptance) through the screen. The screen shows the refusal code, as the partner screen does. Prerequisites: add a workshop manager to `SEED_EMPLOYEES` (the seed has none), and write `catalog.md §3` for the screen. The new screen identifiers carry glossary rows. One spec titled `49a-62 product master` proves the rows. Phase 1 and its API are committed, so C3 stays open until this closes |

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database. The mapping script must be rewritten against the partner shape first, because the customer and supplier masters became one `partner` record |

## 3. Phase 2, decide before money and inventory land

| # | Item | Blocking question |
| :--- | :--- | :--- |
| M1 | Blowing machine as an accounting unit | Decided, and it is not a cost center. [erpnext-cost-center-2026-11-03.md](tech/erpnext-cost-center-2026-11-03.md) audits the official ERPNext docs: a cost center carries revenue and cost but never stock, cash, or a balance sheet. The machine buys its own resin, has no legal identity and no bank account, and Vạn Phát holds its money, so the shape is one `unit` value on every stock movement, cash voucher and document, plus a due-to balance against the machine. Rows `v3-machine-is-independent-unit-2026-11-03` and `v3-unit-dimension-not-cost-center-2026-11-03`. Remaining work: build the column into `money` and `inventory` from their first migration, and build the month-end settlement that computes the unit profit and posts the 50/50 split. A second company replaces this only if the machine gains a legal identity or a bank account |
