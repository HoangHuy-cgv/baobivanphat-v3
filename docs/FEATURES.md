# V3 features still to build

This file is the delivery spec for work that has no screen yet. A screen that exists today is described in [docs/features/](features/README.md), and its recipe names the browser spec that proves it; this file does not repeat those recipes, their columns, or their commands.

One row per unbuilt feature. `Goal` is why it exists. `Done when` is the end state a stranger can check. `See what` is the artifact a technician must return. `Doc` is the file that owns the rule. No row starts before its `Doc` section exists, and no row closes without its `See what`.

[docs/BACKLOG.md](BACKLOG.md) carries the dated, numbered fact that keeps a row open. This file carries what must exist when it closes. The stage plan that sequenced the shipped screens is a record of how they were built, not a promise about what comes next; it lives in [designs/frontend-feature-map.md](designs/frontend-feature-map.md).

## Shipped — the recipes own them now

- `Danh mục`: partners and role authority, product spec, material recipe, materials, print tools, employees, VAT settings (C1–C7) — [features/catalog.md](features/catalog.md).
- `Xin giá`: request, workshop pricing, rejection, conversion, history (Q1–Q4) — [features/sales-quotations.md](features/sales-quotations.md).
- `Đơn hàng`: draft, deposit, confirmation, route, invoice flag, edit, cancellation, spec snapshot (S1–S8, S10) — [features/sales-order-create.md](features/sales-order-create.md).
- `Tài chính`: receivables, receipts, payments, refunds, `Máy thổi`, invoice flag, change log (Y1, Y2, Y4–Y9) — [features/money.md](features/money.md).
- Sign in, forced password change, home screen, screen access (A1–A4) — [features/access-sign-in.md](features/access-sign-in.md).
- `Kho & Mua hàng` (`/inventory`) and `Công và lương` (`/luong`) are title-only screens kept in the sidebar on purpose; they hold no flow and no recipe.

## Open inside a shipped area

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1a | Credit payment mode | A third customer mode, for a customer who buys on account | A `credit` customer passes confirmation but still prepays 100% of cylinder value, and a fourth mode is refused by the stored row | The confirmed order of a credit customer, then the refusal of a fourth value | [catalog.md §1](business/catalog.md), [money.md §1.2](business/money.md) |
| S2a | Deposit auto-advance and accountant release | Reaching the deposit threshold moves the order without a click | A posted receipt crossing 50% confirms the order by itself, and the accountant can release a smaller deposit with the approving employee recorded | Both runs, with the order row before and after | [flow.md §2.2](business/flow.md), [money.md §3](business/money.md) |
| S9 | Automatic production settlement | The commercial basis switches from ordered quantity to produced output without a manual step | `produced > 0` moves `amount_to_collect` to the settled total with no lock button | One order before and after its first output report | [flow.md §2.4](business/flow.md), [money.md §3](business/money.md) |
| Y3 | Gate 2 before accessory steps and delivery | Nothing is finished or shipped while money is owed | Accessory steps and delivery confirmation are refused while `Còn phải thu > 0` | A refused accessory step and a refused delivery, then both passing after payment | [money.md §3](business/money.md), [flow.md §2.4](business/flow.md) |
| Q5 | `Xin giá` purge | Expired and cancelled requests do not accumulate forever | A purge deletes expired and cancelled requests and never a converted one | Rows before and after a purge | [flow.md §1.2](business/flow.md) |
| U1b | `Chia 50/50 kết quả tháng` | Settle a `Máy thổi` month between `Vạn Phát` and `Tuệ Nhi` from the screen | The settlement control exists on `Máy thổi`, closes the month, and locks it against later vouchers | Closed month with its shares, then a refused voucher in that month | [money.md §6](business/money.md), [blowing-settlement.md](tech/blowing-settlement.md) |

## Purchase

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | `origin=order` links to sales order / order lines; carries `material_id` (`printed_film`) or `product_id` (`pouch`) with BOM suggestion editable for supplier MOQ | Purchase order linked to the order | [supply.md §1.1](business/supply.md) |
| P2 | Stock purchase | Replenish shared stock | `origin=stock` carries no sales order (`material_id` or `product_id`) | Purchase order with no order link | [supply.md §1.1](business/supply.md) |
| P3 | Material need | Show the BOM need on the PO creation drawer | Suggested quantities pre-filled from BOM (+2% on `printed_film`); accountant edits PO lines directly | PO drawer with BOM suggestion | [supply.md §1.1](business/supply.md) |
| P4 | Goods receipt | Received quantity enters stock and opens payable | Records actual received quantity (including roll/film delivery variances); partial keeps the line open | Receipt posted + partial receipt | [supply.md §1.2](business/supply.md), [flow.md §4](business/flow.md) |
| P5 | Supplier return | Wrong material goes back, payable shrinks | The accountant creates; the accountant or Director posts (`receipt_done`) so stock and payable both drop | Return posted, both numbers move | [supply.md §1.2](business/supply.md), [money.md §2](business/money.md) |
| P6 | Computed PO status | Status follows receipts, never an edit | 1 of 2 received shows `partial_receipt`; `PO` cancel blocked while `receipt_done` `PN` exists | Purchase order with one partial receipt | [supply.md §1.1](business/supply.md) |

## Print

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to one silk shop, many orders | Accountant or Director creates job across orders (`tui_ngcs`, printed `single_film_pouch`) | Job with multiple orders | [supply.md §3](business/supply.md) |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable slip (`In`) lists every order and quantity | Printed slip | [supply.md §3](business/supply.md) |
| R3 | Return | Goods come back in one or several deliveries | Accountant or Director records `returned_qty` and `damaged_qty` (`<= sent_qty`) per order line | Partial/full return, job closes | [supply.md §3.1](business/supply.md) |
| R4 | Write-off | Damaged print goods reduce stock with no payable | `damaged_qty > 0` posts `print_writeoff` row; stock drops; zero payable penalty on damaged qty | Job closed with write-off | [supply.md §3.2](business/supply.md) |
| R5 | Outstanding view | See what is still at the shop | Tab `Phiếu gửi in` shows sent/returned/damaged and status (`job_draft`..`closed`/`cancel`) | Screen with open/closed jobs | [supply.md §3.1](business/supply.md) |
| R6 | Print payable | The shop is paid from its open payables, ex-VAT, with no monthly statement | Payable opens on good `returned_qty` when return posts | Payable after return | [supply.md §3.2](business/supply.md), [money.md §5](business/money.md) |

## Production

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One work order per order, split into stages | Stages are ghep, cat, gan phu kien; a stage the order does not need is skipped; a delivery cuts from the same work order | Two work orders from one line | [flow.md §3](business/flow.md), [supply.md §4](business/supply.md) |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` carries no sales order and no accessory step; output posts `production_in` to stock | Stock work order after an informal report | [glossary.md §4](business/glossary.md), [flow.md §3.1](business/flow.md) |
| M3 | Issue on submit | No negative stock | Submitting checks and issues BOM materials (film and accessories); if stock cannot cover it the submit is refused and the order stays `draft` | Refused submit, then a successful one | [flow.md §3.2](business/flow.md) |
| M4 | Report step | The technician reports output, not waste | Good quantity entered, waste computed against theoretical target | Step report with waste | [supply.md §4.2](business/supply.md) |
| M5 | Step chaining | Accessory steps consume up to what the previous step reported | Accessory step capped by previous reported quantity | Capped report | [flow.md §3](business/flow.md) |
| M6 | Cut conversion | Metres become bags | `theoretical_bags = finished_meter*1000/cut_pitch_mm` displays target and computes `% waste` (flags > 2%) | Report showing computed waste | [supply.md §4.2](business/supply.md) |
| M7 | Accessory steps | Spout, handle, tag enforce Gate 2 (`order_receivable = 0`) | Order spout → handle → tag; `tui_ngcs` requires spout; all accessory step actions blocked until Gate 2 clears | Gate 2 block then accessory report | [flow.md §2.4](business/flow.md) |
| M8 | Kanban | The floor sees work, not money | One card per unskipped step; drag does not change quantity | Board with skipped steps absent | [ui-list-drawer-contract.md §5.3](designs/ui-list-drawer-contract.md) |
| M9 | Rework | A finished step is never reopened | Rework is a standard new work order (`SX`) with reason in `Ghi chú`, trimmed BOM issues, and `correct_step_report` on overstated steps so summed `produced_qty` never double-bills | New work order linked to the line | [flow.md §3.2](business/flow.md) |
| M10 | Claim and notify | Technicians pick up work on a phone | Technician opens Telegram link `/floor/job/:id`, claims/pauses/resumes/reports/completes card; QLSX or Director can edit/complete any card | Phone screenshot of claimed & paused cards | [flow.md §3.2](business/flow.md), [roles.md §2](business/roles.md) |

## Delivery

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | Delivery note | Proof that goods left | The accountant writes the note, the warehouse issues against it, the driver signs, and the accountant attaches the photo which marks it delivered | Draft photo save + Accountant confirmation | [flow.md §4.1](business/flow.md), [roles.md §2](business/roles.md) |
| D2 | Delivery caps & readiness | Physical tolerance + finished readiness | Remainder uses `settled_qty` (minus net delivered & non-return drafts); `Chờ giao` requires `in_returned_good_qty` / `produced_qty` so `PX` never bypasses `IN`/`SX`; Gate 2 enforced | Over-cap or unready `PX` rejected | [flow.md §4.1](business/flow.md) |
| D3 | Many deliveries | One order ships in parts | Several delivery notes per order (`Phiếu thu hồi hàng` `is_return` reduces net delivered cleanly) | 3 notes, ledger sums them | [flow.md §4.2](business/flow.md) |
| D4 | Overpayment refund from the order | Customer is not charged for bags that never came | Excess `order_paid - amount_to_collect` (`Cần hoàn khách`) refunded through the `Hoàn khách` picker the cash desk already offers | Refund voucher created and approved | [money.md §4](business/money.md) |

## Inventory (`Kho & Mua hàng`)

The screen exists as a title only. `I4` is not here because print-tool location already ships on `Danh mục` → `Trục in`.

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth | Every movement is a row; balance is derived | Balance rebuilt from ledger equals displayed balance | [supply.md §2](business/supply.md) |
| I2 | Movement kinds | Every stock change has a reason | Canonical kinds enforced by constraint (including `production_in`) | Rejected unknown kind | [glossary.md §14](business/glossary.md) |
| I3 | Manual adjustment | Counts drift, corrections stay visible | Counted actual balance derives signed `adjustment` delta with actor & note | Adjustment row | [supply.md §2](business/supply.md) |
| I5 | Scrap | Waste and scrap are two numbers, not one | One `scrap_in` per end-of-run weighing; selling scrap clears `scrap_balance > 0` via atomic `adjustment` + `PT` (`scrap_sale`) | Ledger rows, then zero balance after sale | [supply.md §2](business/supply.md) |

## Cross-cutting open rows

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A5 | Five roles | The floor holds five roles, not seven | The role list, permission matrix, screens, and specs all carry five; `warehouse` and `worker` are gone | The refused sign-in of a retired role, and every screen still opening for the five | [roles.md §1](business/roles.md) |
| Y10 | Cash account registry | The four accounts become a list the accountant can extend | A fifth account is added on `Cài đặt` and posted against | New account chip on a voucher | [money.md §1.4](business/money.md) |
| Y11 | Inter-party trade documents | Trade between Vạn Phát, Máy thổi, and Tuệ Nhi gets a document per direction | The `Máy thổi` close derives revenue and cost from those documents, not from typed numbers | One document per direction and a close that reads them | [money.md §6](business/money.md) |
| Z2 | Attachments outside the database | Photos and design files survive a rebuild | Upload, retention, and expiry live outside the database; a delivery photo expires on schedule | A photo that is stored, read back, and expires | [glossary.md §1](business/glossary.md), [stack.md](tech/stack.md) |
| Z4 | Effective-dated rules | A rule change never rewrites an old document | Every dated rule behaves like the VAT rate: new documents follow the new rule, old ones keep theirs | A dated change that leaves an earlier document untouched | [money.md §1.2](business/money.md) |

## What happens next

Nothing here is ordered by this file. Each row states the dependency that must exist before it can be proven, and [docs/BACKLOG.md](BACKLOG.md) states the concrete fact that keeps it open today.
