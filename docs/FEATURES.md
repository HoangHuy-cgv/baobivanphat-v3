# v3 features

One row per feature. `Goal` is why it exists. `Done when` is the end state a stranger can check.
`See what` is the artifact a technician must return. `Doc` is the file that owns the rule.

No row is implemented before its `Doc` section exists. No row is closed without its `See what`.

The `Must reject` cell of [supply.md §4](business/supply.md) still owns the route
rules.

## catalog

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | Partner master | One record per party, holding the customer role, the supplier role, or both, under one `DT` code | Create a partner once and it gets one five-digit `DT` code; a partner with both roles appears under both filters; identity fields are stored once and the role fields (payment mode, salesperson, supplier kind) per role; a new customer role starts `prepaid` and a `silk` supplier role is always `postpaid`; every edit writes one change-log row per changed field; a partner that leaves the active list is logged on the status field | Browser run of create, the two filters, edit and its change log, the mode refusals, and deactivation | [catalog.md §1](../docs/business/catalog.md), [money.md §1.2](../docs/business/money.md), [money.md §2](../docs/business/money.md) |
| C2 | Partner role authority | Authority follows the role flag, and a refusal is whole | A customer-owned field or the customer role needs the customer action; a supplier-owned field or the supplier role needs the supplier action; a save that touches a field the actor may not change stores nothing and returns 403; only the Director deactivates | Browser run of each refusal, with the stored row and the change log unchanged | [catalog.md §1](../docs/business/catalog.md), [roles.md §2](../docs/business/roles.md), [roles.md §4](../docs/business/roles.md) |
| C3 | Product spec | Physical spec drives the factory, not the product name | Five pouch dimensions stored per [catalog.md §6](business/catalog.md)–7, plus `size_class` and `colour` for stocked bags; a spec that breaks its group is refused whole; every accessory step is derived from `closure`, `handle_type` and `features` | Browser run of one create per group through the screen | [supply.md §2](../docs/business/supply.md) owns the spec, [catalog.md §6](business/catalog.md), [§7](../docs/business/catalog.md), [§8](../docs/business/catalog.md) own the dimensions and closures, `catalog.md §3` owns the screen |
| C4 | Product BOM | Material consumption per unit, separate from spec | Current BOM rows editable on the product (`change_log` records edits); the BOM unit follows the product group | Product BOM saved and updated | [supply.md §2](../docs/business/supply.md) |
| C5 | Material master | Every purchasable input has an item, else stock cannot move | The material row carries the item id a purchase line links; every edit is logged; a role without the action is refused | Browser run of create, edit, the item id, and the 403 | [catalog.md §2](../docs/business/catalog.md), [supply.md §5.2](../docs/business/supply.md) |
| C6 | Employee master | One person, at most one role | Hired with a name, a phone, and one assignable role, never the Director's chair; a role move and an offboard each write one change-log row; an inactive employee cannot sign in | Hire, role move, and offboard by the Director, the workshop manager, or the accountant, the refused second role, and the refused sign-in after offboard | [roles.md §1](../docs/business/roles.md) |
| C7 | Print tool master | Customer property with a last-known place | Five locations from [glossary.md §12](../docs/business/glossary.md); code supports `[A-Z0-9_-]` and is editable; no stock document; every edit is logged | Print tool row after create/edit, and the refused stock document | [glossary.md §12](../docs/business/glossary.md), [catalog.md §5](../docs/business/catalog.md) |

## sales

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | Draft order | A quotation is the same record, not a second table | Draft created with lines selecting catalog products | List shows the draft | [flow.md §1](../docs/business/flow.md) |
| S2 | Confirm order | `draft → sale` opens the receivable (`amount_to_collect - order_paid`) | State change, single `print_type`, receivable = order total; fixed-group BOM checked at confirm (`laminated_pouch` BOM checked on `POST /route`) | Before/after row | [flow.md §1](../docs/business/flow.md) |
| S3 | Pre-child record lock | The first child PO, work order, print job, or delivery freezes the sales record | Accountant or Director edits confirmed `sale` before child docs with reason (`change_log`; `workshop_manager` switches `Tuyến` via `/route` before `PO`/`SX`); edits after child docs rejected (`line_locked_by_child`) | Allowed edit before PO + rejected edit after PO | [flow.md §1.3](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) |
| S4 | Intentional edit history | Only human edits are logged | Actor, field, before, after stored; automatic changes not stored | Two edits, one logged | [glossary.md §15](business/glossary.md) |
| S5 | Cancel draft | Close a rejected quotation | `draft → cancel`; no rejection note is written; code not reused | Cancelled row | [flow.md §1](../docs/business/flow.md) |
| S6 | Cancel confirmed order | Only Director, and only when no child is live | Cancelled after the children are cancelled newest first | Rejected cancel in each blocking case | [flow.md §8](../docs/business/flow.md) |
| S8 | Line quantity ledger | One place holds ordered/received/produced/delivered/remaining | All five derived, none typed by hand | Ledger after 2 receipts + 2 deliveries | [flow.md §2](../docs/business/flow.md) |
| S9 | Automatic production settlement | The commercial basis switches from ordered to actual produced output automatically | `produced > 0` updates `amount_to_collect` to `settlement_total` automatically without a manual lock button | Order before/after production report | [flow.md §2.1](../docs/business/flow.md), [money.md §1.3](../docs/business/money.md) |
| S10 | Spec snapshot on the line | A later product edit never moves an existing order | The line snapshots the spec and BOM it was created with; a later product or BOM edit changes no existing line | Two orders, old and new spec | [supply.md §2](../docs/business/supply.md) |

## purchase

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | `origin=order` links to sales order / order lines; carries `material_id` (`printed_film`) or `product_id` (`pouch`) with BOM suggestion editable for supplier MOQ | Purchase order linked to the order | [supply.md §5.1](../docs/business/supply.md) |
| P2 | Stock purchase | Replenish shared stock | `origin=stock` carries no sales order (`material_id` or `product_id`) | Purchase order with no order link | [supply.md §5.1](../docs/business/supply.md) |
| P3 | Material need | Show the BOM need on the PO creation drawer | Suggested quantities pre-filled from BOM; accountant edits PO lines directly | PO drawer with BOM suggestion | [supply.md §5.3](../docs/business/supply.md) |
| P4 | Goods receipt | Received quantity enters stock and opens payable | Records actual received quantity (including roll/film delivery variances); partial keeps the line open | Receipt posted + partial receipt | [supply.md §5.4](../docs/business/supply.md), [flow.md §3](../docs/business/flow.md) |
| P5 | Supplier return | Wrong material goes back, payable shrinks | Warehouse drafts on `/floor/inventory` or Accountant creates; Accountant or Director posts (`receipt_done`) so stock and payable both drop | Return posted, both numbers move | [supply.md §1.2](../docs/business/supply.md), [money.md §2](../docs/business/money.md) |
| P6 | Computed PO status | Status follows receipts, never an edit | 1 of 2 received shows `partial_receipt`; `PO` cancel blocked while `receipt_done` `PN` exists | Purchase order with one partial receipt | [supply.md §1.1](../docs/business/supply.md) |

## print

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to one silk shop, many orders | Accountant or Director creates job across orders (`tui_ngcs`, printed `single_film_pouch`) | Job with multiple orders | [supply.md §3](../docs/business/supply.md) |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable slip (`In`) lists every order and quantity | Printed slip | [supply.md §3](../docs/business/supply.md) |
| R3 | Return | Goods come back in one or several deliveries | Accountant or Director records `returned_qty` and `damaged_qty` (`<= sent_qty`) per order line | Partial/full return, job closes | [supply.md §3.1](../docs/business/supply.md) |
| R4 | Write-off | Damaged print goods reduce stock with no payable | `damaged_qty > 0` posts `print_writeoff` row; stock drops; zero payable penalty on damaged qty | Job closed with write-off | [supply.md §3.2](../docs/business/supply.md) |
| R5 | Outstanding view | See what is still at the shop | Tab 5 `Phiếu gửi in` shows sent/returned/damaged and status (`job_draft`..`closed`/`cancel`) | Screen with open/closed jobs | [supply.md §3.1](../docs/business/supply.md) |
| R6 | Print payable | The shop is paid from its open payables, ex-VAT, with no monthly statement | Payable opens on good `returned_qty` when return posts | Payable after return | [supply.md §3.2](../docs/business/supply.md), [money.md §5](../docs/business/money.md) |

## production

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One line, run size chosen by QLSX | Skip set frozen at creation; several work orders per line is normal | Two work orders from one line | [flow.md §2](../docs/business/flow.md), [supply.md §4](../docs/business/supply.md) |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` carries no sales order and no accessory step; output returns to stock | Stock work order after an informal report | [glossary.md §4](../docs/business/glossary.md), [flow.md §2.1](../docs/business/flow.md) |
| M3 | Issue on submit | No negative stock | Submitting checks and issues BOM materials (film and accessories); if stock cannot cover it the submit is refused and the order stays `draft` | Refused submit, then a successful one | [flow.md §2.2](../docs/business/flow.md) |
| M4 | Report step | The technician reports output, not waste | Good quantity entered, waste computed against theoretical target | Step report with waste | [supply.md §4.2](../docs/business/supply.md) |
| M5 | Step chaining | Accessory steps consume up to what the previous step reported | Accessory step capped by previous reported quantity | Capped report | [flow.md §2](../docs/business/flow.md) |
| M6 | Cut conversion | Metres become bags | `theoretical_bags = finished_meter*1000/cut_pitch_mm` displays target and computes `% waste` (flags > 2%) | Report showing computed waste | [supply.md §4.2](../docs/business/supply.md) |
| M7 | Accessory steps | Spout, handle, tag enforce Gate 2 (`order_receivable = 0`) | Order spout → handle → tag; `tui_ngcs` requires spout; all accessory step actions blocked until Gate 2 clears | Gate 2 block then accessory report | [flow.md §1.4](../docs/business/flow.md) |
| M8 | Kanban | The floor sees work, not money | One card per unskipped step; drag does not change quantity | Board with skipped steps absent | [ui-list-drawer-contract.md §5.3](designs/ui-list-drawer-contract.md) |
| M9 | Rework | A finished step is never reopened | Rework is a standard new work order (`SX`) with reason in `Ghi chú`, trimmed BOM issues, and `correct_step_report` on overstated steps so summed `produced_qty` never double-bills | New work order linked to the line | [flow.md §2.2](../docs/business/flow.md) |
| M10 | Claim and notify | Technicians pick up work on a phone | Technician opens Telegram link `/floor/job/:id`, claims/pauses/resumes/reports/completes card; QLSX or Director can edit/complete any card | Phone screenshot of claimed & paused cards | [flow.md §2.2](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) |

## delivery

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | Delivery note | Proof that goods left | Warehouse drafts (`delivery_draft` + `<= 5 MiB` photo) on `/floor/inventory` or Accountant/Director creates; strictly Accountant/Director confirms (`delivery_done`) | Draft photo save + Accountant confirmation | [flow.md §3.1](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) |
| D2 | Delivery caps & readiness | Physical tolerance + finished readiness | Remainder uses `settled_qty = produced > 0 ? produced : ordered` (minus net delivered & non-return drafts); `Chờ giao` requires `in_returned_good_qty` / `produced_qty` so `PX` never bypasses `IN`/`SX`; Gate 2 enforced | Over-cap or unready `PX` rejected | [flow.md §3.1](../docs/business/flow.md) |
| D3 | Many deliveries | One order ships in parts | Several delivery notes per order (`Phiếu thu hồi hàng` `is_return` reduces net delivered cleanly) | 3 notes, ledger sums them | [flow.md §3.2](../docs/business/flow.md) |
| D4 | Overpayment refund | Customer is not charged for bags that never came | Excess `order_paid - amount_to_collect` (`Cần hoàn khách`) refunded via Director-approved `PC` (`customer_refund`) or `PT` cancel/re-allocation | Refund voucher created and approved | [money.md §4](../docs/business/money.md) |

## inventory

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth | Every movement is a row; balance is derived | Balance rebuilt from ledger equals displayed balance | [supply.md §2](../docs/business/supply.md) |
| I2 | Movement kinds | Every stock change has a reason | Canonical kinds enforced by constraint | Rejected unknown kind | [glossary.md §14](../docs/business/glossary.md) |
| I3 | Manual adjustment | Counts drift, corrections stay visible | Counted actual balance derives signed `adjustment` delta with actor & note | Adjustment row | [supply.md §2](../docs/business/supply.md) |
| I4 | Print tool location | Know where the customer's tool is | Location change recorded; only last location kept | Print tool row after a move | [glossary.md §12](../docs/business/glossary.md) |
| I5 | Scrap | Waste and scrap are two numbers, not one | One `scrap_in` per end-of-run weighing; selling scrap clears `scrap_balance > 0` via atomic `adjustment` + `PT` (`scrap_sale`) | Ledger rows, then zero balance after sale | [supply.md §2](../docs/business/supply.md) |

## money

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Y1 | Receive money (`PT`) | Record customer payments and advances (`Payment Entry` shape) | `cash_voucher` (`receive`) + `cash_voucher_line` references one order (prepaid) or multiple orders (postpaid), or leaves `unallocated_amount` for later allocation | Posted `PT` with order references + unallocated remainder | [money.md §1.1](../docs/business/money.md), [§4](../docs/business/money.md) |
| Y2 | Unallocated advance | Track customer advances without a separate wallet table | `unallocated_amount = amount - sum(allocated_amount) - sum(posted_refunds_on_pt) >= 0`; Accountant/Director attaches new reference lines to open orders | Over-allocation above available balance rejected | [money.md §1.2](../docs/business/money.md) |
| Y3 | Two prepaid gates | Do not start work on an unpaid order or ship before full settlement | Gate 1: deposit + 100% cylinder before `Tuyến`/PO/SX/IN. Gate 2: `order_receivable = 0` before accessory steps and delivery confirmation | Blocked until paid; proceeds when paid | [money.md §3](../docs/business/money.md) |
| Y4 | Pay supplier (`PC`) | One voucher, one or many purchase/print documents | Partial payment allowed; never exceeds open payable | Over-payment rejected | [money.md §2](../docs/business/money.md) |
| Y5 | Customer refund (`PC`) | Overpayment goes back with Director approval | Accountant creates `customer_refund` as `draft`, Director approves to `posted` (or Director creates as `posted` in 1 step) | Refund waiting for approval, then posted | [money.md §2](../docs/business/money.md) |
| Y6 | Cancel voucher | Fix erroneous vouchers without negative numbers or hard deletes | Accountant or Director cancels (`posted → cancel`) with a reason in `change_log` (forbidden in `Máy thổi` settled months & on settlement vouchers) | Cancelled voucher + updated `order_paid` | [money.md §2](../docs/business/money.md) |
| Y7 | Receivables, payables, aging | Know who owes what | `Công nợ` separates partner receivables and payables without netting | Balances verified on `/money` | [money.md §1](../docs/business/money.md) |
| Y8 | Invoice flag | Track, do not issue | Flag toggles on order and purchase order (`accountant`/`director` only); no number, no date, no PDF | Toggled flag on order and purchase order | [glossary.md §10](../docs/business/glossary.md) |
| Y9 | Accounting-ready data | No migration when the accounting module arrives | Every field in `money.md §1` is stored and survives a round trip | Export of one month matching stored voucher fields | [money.md §1](../docs/business/money.md) |

## unit

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | Accounting unit (`van_phat` / `blowing_machine`) | Blowing machine tracks own operating revenue/cost & `Quỹ Máy thổi`, sharing cash accounts | Monthly operating P&L settles **50/50 between `Vạn Phát` and `Tuệ Nhi`** (`PC`/`PT` `other`, odd `1đ` to `Vạn Phát`, skipping `0 đ` vouchers) by Director/Accountant once month ends, locking settled months permanently | Unit totals + 50/50 settlement + settled-month lock | [money.md §6](../docs/business/money.md) |

## access

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Sign in | Phone number, lockout, audit | Lockout after failures; every attempt audited; Director unlocks | 5 failed attempts → locked row, then Director unlock row | [roles.md §3](../docs/business/roles.md) |
| A2 | Permission matrix | One table decides every action | Matrix from [roles.md §2](../docs/business/roles.md) enforced in service layer (`workshop_manager` excluded from sales edits; `sales` excluded from `PX`; `warehouse` excluded from `IN`) | Denied action returns 403 | [roles.md §2](../docs/business/roles.md) |
| A3 | Screen access | A role opens only its screens | 5 Desktop hubs (`/sales` `Đơn hàng`, `/inventory` `Kho & Mua hàng`, `/production` `Sản xuất`, `/money` `Tài chính`, `/catalog` `Danh mục`), `/me`, and 2 standalone phone views (`/floor/inventory`, `/floor/job`) gated per [roles.md §3](../docs/business/roles.md) | Roles see entitled links & `403` refusal page on forbidden URLs | [roles.md §3](../docs/business/roles.md) |
| A4 | Own versus all | Sales sees only its own book | Sales sees only `salesperson_id === me.id` on `Đối tác` & `Đơn hàng` | Cross-read denied (`403`) | [roles.md §2](../docs/business/roles.md) |

## platform

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Z1 | Sequences | Codes are gapless per prefix | `DH / PO / PN / PX / SX / IN / PT / PC` from one table | Two concurrent creates, no duplicate | [glossary.md §15](../docs/business/glossary.md) |
| Z2 | Attachments | Photos and design files live outside the database | `<= 5 MiB` upload (`PX` proof photo, return photo, placeholder design filename `design_file_key` until R2 upload pipeline lands) | Photo/attachment verified | [glossary.md §1](../docs/business/glossary.md) |
| Z3 | Change log | Who changed what, when | `entity`, `field`, `before`, `after`, `actor`, `time` (supplier/price entries redacted from `sales` and `workshop_manager`) | Log row verified with redaction | [glossary.md §15](../docs/business/glossary.md) |

## Build order

Delivered across Stages 0–7 (`UI-CONTRACT`..`UI-ME-HOME`) in [docs/designs/frontend-feature-map.md](designs/frontend-feature-map.md), consolidating Desktop navigation to 5 hubs (`catalog`, `sales` `Đơn hàng`, unified `inventory` `Kho & Mua hàng`, `money` `Tài chính`, `production` `Sản xuất`), footer `/me` (`Công và lương`), and 2 standalone Telegram-linked phone micro-pages (`/floor/inventory`, `/floor/job`):

1. `platform` + `access` — sign-in, shared UI kit, shell, and role gates
2. `catalog` — master data, including pouch matrix & `sales` own `Đối tác` scoping
3. `sales` — `Đơn hàng` root hub (`Bước tiếp theo`, `Tuyến` routing)
4. `inventory` — unified `Kho & Mua hàng` (`PO`, `PN`, `PX`, `IN`, `/floor/inventory`)
5. `money` — `PT`/`PC` (`Payment Entry`), order settlement, `Hoàn khách`, `Máy thổi` 50/50
6. `production` — workshop Kanban/SX (`Lệnh sản xuất`), `/floor/job/:id`, auto-settlement
7. `me` + `/` landing — personal `Công và lương` and role-scoped landing strip
