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
| B2 | A code check command in `AGENTS.md` Verify | The stack is chosen; the first module adds the command with its import-boundary check |
| B3 | CI on GitHub Actions for the three document tools | Needs the repo's Actions settings and a runner that installs Vale, lychee, qsv |
| B5 | Data migration plan from the v2 database | Needs the cleaned column map and the decided schema; the schema is in `decisions.tsv` |

## 2. Waiting on the operator

| # | Item | What I would write | Blocked by |
| :--- | :--- | :--- | :--- |
| D3 | The four `open` rows in `docs/migration/v2-columns.tsv` | Close each row once the schema lands; B6-B10 are decided | nothing |
| D4 | Phone screens: what the technician sees | A short `docs/business/phone.md` mapping the three phone actions to screens | the operator's answer |
| D5 | Glossary coverage pass | Every term used in the docs gets a row, or a decision that it does not need one | nothing |

## 3. Needs the operator (business)

| # | Question | Why it blocks | Proposed answer |
| :--- | :--- | :--- | :--- |
| B8 | Who may attach or replace a design file? | The role matrix has no row, and a printed order cannot be confirmed without one | Sales attaches it on the draft; the workshop manager or the Director may replace it before the purchase or the silk dispatch |
| B9 | When is `sent_at` set? | It fixes when Sales stops editing and when the 15-day draft deletion starts | The explicit "Gửi báo giá" action, not an export and not a print |
| B11 | Who edits master data and the selling price? | The matrix gates order actions but not catalog rows; `catalog` is the second module built | Sales edits customers; the accountant edits suppliers and materials; the workshop manager edits products, specs, and BOMs; the Director or the accountant sets the selling price |

## 4. Closed

| Date | Item |
| :--- | :--- |
| 2026-11-01 | v3 document set created: policy, glossary, pouch matrix, flow, supply, money, roles, features |
| 2026-11-01 | ERPNext chosen as the single baseline repo; Odoo dropped |
| 2026-11-01 | Pouch model split into five dimensions; 11 styles reduced to 8 |
| 2026-11-01 | Cash voucher kinds renamed to `receive` / `pay`, removing the collision with goods receipts |
| 2026-11-01 | One `change_log`, one role per employee; the second history table and the multi-role join table are dropped |
| 2026-11-01 | Complete derived-value list (now in flow 2 and money 1), matching the 12 money values in v2 code |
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
| 2026-11-03 | Stack accepted: Cloudflare free; one Worker, D1, R2, better-auth, Drizzle, Vite + React |
| 2026-11-03 | Vendor skills pinned from `cloudflare/skills` and `better-auth/skills`; no invented skill |
| 2026-11-03 | POLICY reduced to code shape; business rules, names, and history stay in their own files |
| 2026-11-03 | B6 BOM: child rows, versioned; the order line snapshots the BOM version |
| 2026-11-03 | B7 price: one current price on the product; the line snapshots it |
| 2026-11-03 | B10 `tax_code`: nullable text on customer and supplier |
| 2026-11-03 | B4 dropped: Cursor is not used on this machine |
