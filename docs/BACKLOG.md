# Backlog

Open work, split by who can close it. `docs/OPEN-QUESTIONS.md` holds the business questions behind
bucket 3.

## 1. Needs Bin (technical)

| # | Item | Why Bin |
| :--- | :--- | :--- |
| B1 | Stack, database, hosting | Bin decides technical detail; the docs assume none |
| B2 | A code check command in `AGENTS.md` § Verify | Nothing to check until the stack exists |
| B3 | CI on GitHub Actions for the three document tools | Needs the repo's Actions settings and a runner that installs Vale, lychee, qsv |
| B4 | Cursor GitHub App access to the private repo | Operator grants it once; Bin cannot clone until then |
| B5 | Data migration plan from v2 D1 to the v3 database | Depends on B1 and on the cleaned column map |
| B6 | `bom_json` shape: one JSON column or child rows | Affects the catalog schema and the material-need query |
| B7 | `price_vnd` and `print_price_vnd` placement | Decides where a selling price and a print price live |
| B8 | `design_file` state on the line | Decides the design-file gate before a purchase or a silk dispatch |
| B9 | When `sent_at` is set | Pressing send, exporting the quote, or the first print |
| B10 | A stock purchase line for accessories | Stock item only, or also the product it is bought for |
| B11 | Where rounding happens | On the document total, or per line first |

## 2. Can be closed without Bin (proposed, waiting on the operator)

| # | Item | What I would write | Blocked by |
| :--- | :--- | :--- | :--- |
| D1 | `supplier_return` document shape | A section in `supply.md`: fields, states, who confirms, what it does to stock and payable | Q6 |
| D2 | Job card claim flow | A section in `supply.md`: claim, release, timeout, reassignment, who may correct a report | Q10–Q14 |
| D3 | The five `open` rows in `docs/migration/v2-columns.tsv` | Close each row with the operator's answer, then the file has no `open` status left | Q28–Q32 |
| D4 | Phone screens: what the worker sees | A short `docs/business/phone.md` mapping the three phone actions to screens | Q25–Q26 |
| D5 | A worked example through the whole flow | One order from draft to settlement with real numbers, used as the acceptance script | Q33 |
| D6 | Glossary coverage pass | Every term used in the docs gets a row, or a decision that it does not need one | — |

## 3. Needs the operator (business)

All of `docs/OPEN-QUESTIONS.md`. The ten answered on 2026-11-01 are now in `decisions.tsv`.

## 4. Closed in this session

| Date | Item |
| :--- | :--- |
| 2026-11-01 | v3 document set created: policy, glossary, pouch matrix, flow, supply, money, roles, features |
| 2026-11-01 | ERPNext chosen as the single baseline repo; Odoo dropped |
| 2026-11-01 | Pouch model split into five dimensions; 11 styles reduced to 8 |
| 2026-11-01 | Cash voucher kinds renamed to `receive` / `pay`, removing the collision with goods receipts |
| 2026-11-01 | One `change_log`, one role per employee; the second history table and the multi-role join table are dropped |
| 2026-11-01 | Complete derived-value list in `POLICY.md` §4, matching the 12 money values in v2 code |
| 2026-11-01 | Transition context moved out of business docs into `docs/migration/` |
| 2026-11-01 | Every v2 column carries a status in `docs/migration/v2-columns.tsv` |
| 2026-11-01 | Vale, lychee, qsv installed and wired into `AGENTS.md` § Verify; all three pass |
| 2026-11-01 | 89 cross-file references converted to real links so they can be checked |
