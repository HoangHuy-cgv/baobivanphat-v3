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

