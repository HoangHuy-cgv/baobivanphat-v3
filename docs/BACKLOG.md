# Backlog

Open work, split by who can close it. `docs/OPEN-QUESTIONS.md` holds the business questions behind
bucket 3.

## 0. Diagrams

| # | Diagram | State |
| :--- | :--- | :--- |
| G1 | Order lifecycle, draft to settled | built, `docs/diagrams/order-lifecycle.html` |
| G2 | Six product flows | built, `docs/diagrams/six-flows.html` |
| G3 | Money: wallet, gate, settlement | built, `docs/diagrams/money-flow.html` |
| G4 | Stock ledger and the two places | built, `docs/diagrams/stock-ledger.html` |
| G5 | Buying: two origins, receipt, return | built, `docs/diagrams/buying.html` |
| G6 | Roles and screens | built, `docs/diagrams/roles-screens.html` |

## 1. Needs a technical decision

| # | Item | Why it needs a decision |
| :--- | :--- | :--- |
| B1 | Stack, database, hosting | The operator decides with the agent. A proposal for the free plan sits in `docs/tech/cloudflare-2026.md`; the business docs assume no stack |
| B2 | A code check command in `AGENTS.md` Verify | Nothing to check until the stack exists |
| B3 | CI on GitHub Actions for the three document tools | Needs the repo's Actions settings and a runner that installs Vale, lychee, qsv |
| B4 | Cursor GitHub App access to the private repo | The operator grants it once; the repo cannot be cloned until then |
| B5 | Data migration plan from the v2 database | Depends on B1 and on the cleaned column map |
| B6 | `bom_json` shape: one JSON column or child rows | Affects the catalog schema and the material-need query |
| B7 | `price_vnd` placement | Decides where the product selling price lives. Printing sits inside that price, so there is no separate print price |
| B8 | `design_file` state on the line | Decides the design-file gate before a purchase or a silk dispatch |
| B9 | When `sent_at` is set | Pressing send, exporting the quote, or the first print |
| B10 | `tax_code` on customer and supplier | Needed for e-invoice readiness; it is one of the four `open` rows in the v2 column map |

## 2. Waiting on the operator

| # | Item | What I would write | Blocked by |
| :--- | :--- | :--- | :--- |
| D3 | The four `open` rows in `docs/migration/v2-columns.tsv` | Close each row once the schema is fixed; three of them are B6-B8, the fourth is B10 | B1, B6-B8, B10 |
| D4 | Phone screens: what the technician sees | A short `docs/business/phone.md` mapping the three phone actions to screens | the operator's answer |
| D5 | Glossary coverage pass | Every term used in the docs gets a row, or a decision that it does not need one | nothing |

## 3. Needs the operator (business)

None open. `docs/OPEN-QUESTIONS.md` is empty: every question asked so far is answered and written into
`decisions.tsv`.

## 4. Closed in this session

| Date | Item |
| :--- | :--- |
| 2026-11-01 | v3 document set created: policy, glossary, pouch matrix, flow, supply, money, roles, features |
| 2026-11-01 | ERPNext chosen as the single baseline repo; Odoo dropped |
| 2026-11-01 | Pouch model split into five dimensions; 11 styles reduced to 8 |
| 2026-11-01 | Cash voucher kinds renamed to `receive` / `pay`, removing the collision with goods receipts |
| 2026-11-01 | One `change_log`, one role per employee; the second history table and the multi-role join table are dropped |
| 2026-11-01 | Complete derived-value list in `POLICY.md` 4, matching the 12 money values in v2 code |
| 2026-11-01 | Transition context moved out of business docs into `docs/migration/` |
| 2026-11-01 | Every v2 column carries a status in `docs/migration/v2-columns.tsv` |
| 2026-11-01 | Vale, lychee, qsv installed and wired into `AGENTS.md` Verify; all three pass |
| 2026-11-01 | 89 cross-file references converted to real links so they can be checked |
| 2026-11-02 | Worked example: one order from draft to settled, with the rejects a build must produce |
| 2026-11-02 | Route and step matrix merged into one table in `supply.md` 4 |
| 2026-11-02 | `tui_ngcs`: bought as a stock run, not per order; an empty shelf delays the delivery only |
| 2026-11-02 | NGCS size and colour are attributes; each pair is its own product and stock |
| 2026-11-02 | Silk is one outside shop; laminated groups never use it |
| 2026-11-02 | Splitting lives inside laminate; run widths use web width and finished width |
| 2026-11-02 | Diagram 1, order lifecycle |
| 2026-11-02 | Diagram 2, six product flows |
| 2026-11-02 | Print tool replaces the cylinder master: one table, kind from the print type |
| 2026-11-02 | Required deposit by print type; cylinder bought outside the app |
| 2026-11-02 | Scrap is a stocked kg item, weighed at the end of a run and sold with a variance row |
| 2026-11-02 | Diagram 3, money flow |
| 2026-11-02 | Diagram 4, stock ledger |
| 2026-11-02 | Supplier return shape: a receipt with `is_return`, QLSX confirms the defect, the accountant posts; a paid receipt is refunded |
| 2026-11-02 | Six roles: floor helpers do not use the app; technician claims a card, no timeout, no release, pause and resume only |
| 2026-11-02 | Purchase orders belong to the accountant; QLSX never creates one and never sees supplier prices |
| 2026-11-02 | Accessories are bought into shared stock, so they sit outside the prepaid gate; rounding happens on the document total |
| 2026-11-02 | Money is allocated to any open order, including a delivered unpaid one; a refund happens only on request; supplier kinds are material and silk |
| 2026-11-02 | Ten stale decision rows archived: cylinder master, per-receipt work orders, kind receipt, administrator account, exact-quantity POs, per-product silk price, duplicate deposit, overpayment move |
