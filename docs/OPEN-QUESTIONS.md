# Open questions

Two, both copied from [BACKLOG.md §3](BACKLOG.md#3-needs-the-operator-business).

| # | Question | Proposed answer | Why it blocks |
| :--- | :--- | :--- | :--- |
| B8 | Who may attach or replace a design file? | Sales attaches it on the draft; the workshop manager or the Director may replace it before the purchase or the silk dispatch | the role matrix has no row, and a printed order cannot be confirmed without a file |
| B9 | When is `sent_at` set? | the explicit "Gửi báo giá" action, not an export and not a print | it fixes when Sales stops editing and when the 15-day draft deletion starts |
| B11 | Who edits master data and the selling price? | Sales edits customers; the accountant edits suppliers and materials; the workshop manager edits products, specs, and BOMs; the Director or the accountant sets the selling price | the matrix gates order actions but not catalog rows, and `catalog` is the second module built |

A question opens a row here only when a rule cannot be written without it. An answered question leaves this
file and becomes a row in `docs/decisions.tsv`.
