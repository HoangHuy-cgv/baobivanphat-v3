# What proves each rule

The checklist behind the coverage rule in [AGENTS.md](../../AGENTS.md#coverage). A rule is **proven** when
it appears as a numbered step in a worked example with a number that moves, or as a `Must reject` row with the exact
refusal. Anything else is unverified, however true it is.

Status 2026-11-03: every row below has a numbered step or a refusal in
[example-routes.md §7](example-routes.md#7-side-flow-acceptance). The `#` column matches that table. A feature
is not done until a build reproduces the number or the refusal.

## 1. The sixteen checks

| # | Group | Proof | Number or refusal |
| :--- | :--- | :--- | :--- |
| 1 | Supplier return | step | Received 4 080 m at 16 000; return 200 m as `wrong_spec` → stock −200 m, payable −3 456 000, no voucher. If already paid: `receive` voucher 3 456 000, content **NCC hoàn tiền trả hàng** |
| 2 | Supplier return | reject | Return 4 100 m against a 4 080 m receipt; return while on hand is short |
| 3 | Scrap sale | step | Bag 5,5 kg (3,4 + 2,1); buyer weighs 5,2 kg at 6 000 → 31 200 paid, `adjustment` 0,3 kg **cân lại khi bán**, delivery 5,2 kg, balance 0 |
| 4 | Scrap sale | reject | Sell 6 kg from a 5,5 kg bag; a `scrap_in` row with no machine step |
| 5 | Material need | step | Printed film 4 000 m; plain film need 1 000 m against 600 m on hand → suggestion 400 m; accountant sets 0 → no line |
| 6 | Material need | reject | Stock of another product reducing the printed-film suggestion |
| 7 | Purchase shape | reject | A line with no linked item cannot be saved; two suppliers mean two purchase orders |
| 8 | Print price | step | 5 000 NGCS large × 1 000 = 5 000 000 ex-VAT; payable opens on the 5 000 ordered even if 4 900 return |
| 9 | Print outstanding | step | Sent 5 000, returned 4 000 → remaining 1 000; write-off is kilograms only |
| 10 | Rework | step + reject | New work order with a reason; the old step stays `finished`; no cost figure. Reject: reopening a finished step |
| 11 | Kanban | reject | A skipped step has no column; dragging a card changes no quantity |
| 12 | Design file | reject | A printed order without its design file cannot be confirmed; `reprint` with no stored file is refused |
| 13 | Cancel after deposit | step + reject | Paid 120 000 000, no work order, no delivery → cancel: goods portion to the wallet, a produced tool stays charged. Reject: cancel with a live work order |
| 14 | Refund method | step + reject | Refund 162 000 → `PC` voucher, Director approves. Reject: posting the refund without the approval |
| 15 | Invoice flag | step | Flag set on an order and a purchase order; the receivable is identical before and after |
| 16 | Receivables report | step | A delivered unpaid order stays in the list; a `completed` order never appears |

## 2. The card queue

| # | Group | Proof | Number or refusal |
| :--- | :--- | :--- | :--- |
| 17 | Capacity | reject | Claim a fourth cutting card while three run; claim a second laminate card |
| 18 | Pause | step | Pause one of three cutting cards → a fourth claim is accepted; resume → the slot is taken again |
| 19 | Priority | step | Three waiting cards; the third is marked priority → it sits first, the other two keep FIFO order |
| 20 | Priority right | reject | Sales or a technician tries to set the priority flag |

## 3. Money in

| # | Group | Proof | Number or refusal |
| :--- | :--- | :--- | :--- |
| 21 | Accountant voucher | step | The accountant enters 50 000 000 → it enters the wallet on creation, one action |
| 22 | Sales draft | step + reject | Sales enters 50 000 000 → `draft`, wallet unchanged; the accountant confirms → wallet +50 000 000 |

## 4. How a row becomes real

1. A **step** row becomes a numbered line in `example-routes.md` (or `example-order.md` for the main flow),
   with the document code and the numbers, the way steps 1–21 already work.
2. A **reject** row becomes a line in the `Must reject` table of the same file, with the attempt and the
   expected refusal. The `Must reject` cell of [supply.md §4](supply.md#4-route-and-step-matrix) keeps its own
   rows; this file adds the side flows.
3. Later, each row becomes one test. Until then the row is the test: a build that produces a different number
   has broken a rule.

Do not test wording, layout, or a label. A proof is a number that moves, a state that changes, or a refusal
that fires.
