# Backlog

Open work only. Done work lives in git. No business question is open.

## 1. Agent work (no operator answer)

None open.

## 2. Needs the operator

| # | Item | Why it is here |
| :--- | :--- | :--- |
| B5 | Run the v2 data migration | The map is written: [v2-to-v3.md](migration/v2-to-v3.md) and `v2-columns.tsv`. Running it needs read access to the v2 database. The mapping script must be rewritten against the partner shape first, because the customer and supplier masters became one `partner` record |
| B6 | Short delivery on a sales order: decide D1–D3 | [delivery-split.md](designs/delivery-split.md) §4. Six of the ten review findings are already answered by `flow.md`; three business decisions block the refusal register |

## 3. Phase 2, decide before money and inventory land

| # | Item | Blocking question |
| :--- | :--- | :--- |
| M1 | Blowing machine as an accounting unit | Decided, rules codified in [unit.md](business/unit.md). Remaining work: build the `unit` column into `money` and `inventory` migrations, and build month-end settlement. |
