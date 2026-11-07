# v3 features

One row per feature. `Goal` is why it exists. `Done when` is the end state a stranger can check.
`See what` is the artifact a technician must return. `Doc` is the file that owns the rule.

No row is implemented before its `Doc` section exists. No row is closed without its `See what`.

The end-to-end acceptance script is [example-order.md](business/example-order.md). The other five flows and
the side checks sit in [example-routes.md](business/example-routes.md), with a refusal table for each group.
The `Must reject` cell of [supply.md §4](business/supply.md#4-route-and-step-matrix) still owns the route
rules.

## catalog

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | Partner master | One record per party, holding the customer role, the supplier role, or both, under one `DT` code | Create a partner once and it gets one five-digit `DT` code; a partner with both roles appears under both filters; identity fields are stored once and the role fields (payment mode, salesperson, supplier kind) per role; a new customer role starts `prepaid` and a `silk` supplier role is always `postpaid`; every edit writes one change-log row per changed field; a partner that leaves the active list is logged on the status field | Browser run of create, the two filters, edit and its change log, the mode refusals, and deactivation | [catalog.md §1](../docs/business/catalog.md#1-partner-master), [money.md §1.2](../docs/business/money.md#12-payment-mode-and-the-two-prepaid-gates), [money.md §2](../docs/business/money.md#2-supplier-payables) |
| C2 | Partner role authority | Authority follows the role flag, and a refusal is whole | A customer-owned field or the customer role needs the customer action; a supplier-owned field or the supplier role needs the supplier action; a save that touches a field the actor may not change stores nothing and returns 403; only the Director deactivates | Browser run of each refusal, with the stored row and the change log unchanged | [catalog.md §1](../docs/business/catalog.md#1-partner-master), [roles.md §2](../docs/business/roles.md#2-matrix), [roles.md §4](../docs/business/roles.md#4-notes) |
| C3 | Product spec | Physical spec drives the factory, not the product name | Five pouch dimensions stored per [pouch-matrix.md §6](../docs/business/pouch-matrix.md#6-matrix-group-by-style)–7, plus `size_class` and `colour` for stocked bags; a spec that breaks its group is refused whole; every accessory step is derived from `closure`, `handle_type` and `features` | Browser run of one create per group through the screen | [supply.md §2](../docs/business/supply.md#2-product-spec-and-bom) owns the spec, [pouch-matrix.md §6](../docs/business/pouch-matrix.md#6-matrix-group-by-style), [§7](../docs/business/pouch-matrix.md#7-required-dimensions), [§8](../docs/business/pouch-matrix.md#8-matrix--style-by-closure) own the dimensions and closures, `catalog.md §3` owns the screen |
| C4 | Product BOM | Material consumption per unit, separate from spec | Current BOM rows editable on the product (`change_log` records edits); the BOM unit follows the product group | Product BOM saved and updated | [supply.md §2](../docs/business/supply.md#2-product-spec-and-bom) |
| C5 | Material master | Every purchasable input has an item, else stock cannot move | The material row carries the item id a purchase line links; every edit is logged; a role without the action is refused | Browser run of create, edit, the item id, and the 403 | [catalog.md §2](../docs/business/catalog.md#2-material-master), [supply.md §5.2](../docs/business/supply.md#52-shape) |
| C6 | Employee master | One person, at most one role | Hired with a name, a phone, and one assignable role, never the Director's chair; a role move and an offboard each write one change-log row; an inactive employee cannot sign in | Hire, role move, and offboard by the Director, the workshop manager, or the accountant, the refused second role, and the refused sign-in after offboard | [roles.md §1](../docs/business/roles.md#1-roles) |
| C7 | Print tool master | Customer property with a last-known place | Five locations from [glossary.md §12](../docs/business/glossary.md#12-locations); code supports `[A-Z0-9_-]` and is editable; no stock document; every edit is logged | Print tool row after create/edit, and the refused stock document | [glossary.md §12](../docs/business/glossary.md#12-locations), [catalog.md §5](../docs/business/catalog.md#5-print-tool-master) |

## sales

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | Draft order | A quotation is the same record, not a second table | Draft created with lines selecting catalog products | List shows the draft | [flow.md §1](../docs/business/flow.md#1-sales-order) |
| S2 | Confirm order | `draft → sale` opens the receivable (`amount_to_collect - order_paid`) | State change, receivable = order total; BOM required only for manufacturing/accessory products | Before/after row | [flow.md §1](../docs/business/flow.md#1-sales-order) |
| S3 | Pre-child record lock | The first child PO, work order, or print job freezes the sales record | Edits before child docs allowed with reason (`change_log`); edits after child docs rejected (`line_locked_by_child`) | Allowed edit before PO + rejected edit after PO | [flow.md §1.1](../docs/business/flow.md#11-editing-a-draft-or-confirmed-order), [roles.md §4](../docs/business/roles.md#4-notes) |
| S4 | Intentional edit history | Only human edits are logged | Actor, field, before, after stored; automatic changes not stored | Two edits, one logged | [platform.md §2](../docs/business/platform.md#2-change-log) |
| S5 | Cancel draft | Close a rejected quotation | `draft → cancel`; no rejection note is written; code not reused | Cancelled row | [flow.md §1](../docs/business/flow.md#1-sales-order) |
| S6 | Cancel confirmed order | Only Director, and only when no child is live | Cancelled after the children are cancelled newest first | Rejected cancel in each blocking case | [flow.md §8](../docs/business/flow.md#8-cancel) |
| S8 | Line quantity ledger | One place holds ordered/received/produced/delivered/remaining | All five derived, none typed by hand | Ledger after 2 receipts + 2 deliveries | [flow.md §2](../docs/business/flow.md#2-line-quantities) |
| S9 | Automatic production settlement | The commercial basis switches from ordered to actual produced output automatically | `produced > 0` updates `amount_to_collect` to `settlement_total` automatically without a manual lock button | Order before/after production report | [flow.md §2.1](../docs/business/flow.md#21-three-independent-processes-and-automatic-production-driven-settlement), [money.md §1.3](../docs/business/money.md#13-automatic-production-driven-settlement) |
| S10 | Spec snapshot on the line | A later product edit never moves an existing order | The line snapshots the spec and BOM it was created with; a later product or BOM edit changes no existing line | Two orders, old and new spec | [supply.md §2](../docs/business/supply.md#2-product-spec-and-bom) |

## purchase

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | `origin=order` links to sales order / order lines; carries `material_id` (`printed_film`) or `product_id` (`pouch`) with BOM suggestion editable for supplier MOQ | Purchase order linked to the order | [supply.md §5.1](../docs/business/supply.md#51-origins-and-flexibility) |
| P2 | Stock purchase | Replenish shared stock | `origin=stock` carries no sales order (`material_id` or `product_id`) | Purchase order with no order link | [supply.md §5.1](../docs/business/supply.md#51-origins-and-flexibility) |
| P3 | Material need | Show the BOM need on the PO creation drawer | Suggested quantities pre-filled from BOM; accountant edits PO lines directly | PO drawer with BOM suggestion | [supply.md §5.3](../docs/business/supply.md#53-material-need) |
| P4 | Goods receipt | Received quantity enters stock and opens payable | Records actual received quantity (including roll/film delivery variances); partial keeps the line open | Receipt posted + partial receipt | [supply.md §5.4](../docs/business/supply.md#54-receiving-and-returns), [flow.md §3](../docs/business/flow.md#3-receipts) |
| P5 | Supplier return | Wrong material goes back, payable shrinks | Warehouse or accountant drafts, accountant posts; stock and payable both drop | Return posted, both numbers move | [supply.md §5.5](../docs/business/supply.md#55-supplier-returns), [money.md §2](../docs/business/money.md#2-supplier-payables) |
| P6 | Computed PO status | Status follows receipts, never an edit | 1 of 2 received shows `partial_receipt` | Purchase order with one partial receipt | [supply.md §5.2](../docs/business/supply.md#52-shape) |

## print

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to one silk shop, many orders | Job holds lines from several orders; one open job per order | Job with 3 orders | [supply.md §7.1](../docs/business/supply.md#71-shape)–7.2 |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable slip lists every order and quantity | Printed slip | [supply.md §7.2](../docs/business/supply.md#72-dispatch) |
| R3 | Return | Goods come back in one or several deliveries | `returned_qty` and `damaged_qty` recorded per order line | Partial/full return, job closes | [supply.md §7.3](../docs/business/supply.md#73-return) |
| R4 | Write-off | Damaged print goods reduce stock with no payable | If `damaged_qty > 0`, posts `print_writeoff` row with a reason; stock drops; no payable on damaged quantity | Job closed with write-off | [supply.md §7.3](../docs/business/supply.md#73-return) |
| R5 | Outstanding view | See what is still at the shop | Lines with `sent_qty − returned_qty − damaged_qty > 0`, grouped by shop and job | Screen with 2 open jobs | [supply.md §7.6](../docs/business/supply.md#76-outstanding-view) |
| R6 | Print payable | The shop is paid from its open payables, ex-VAT, with no monthly statement | Payable opens on good `returned_qty` when return posts | Payable after return | [supply.md §7.4](../docs/business/supply.md#74-payable), [money.md §2](../docs/business/money.md#2-supplier-payables) |

## production

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One line, run size chosen by QLSX | Skip set frozen at creation; several work orders per line is normal | Two work orders from one line | [flow.md §4](business/flow.md#4-work-orders), [supply.md §8.1](business/supply.md#81-unit-of-work) |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` carries no sales order and no accessory step; output returns to stock | Stock work order after an informal report | [glossary.md §4](../docs/business/glossary.md#4-work-order-origins), [flow.md §4.1](../docs/business/flow.md#41-two-origins) |
| M3 | Issue on submit | No negative stock | Submitting checks and issues BOM materials (film and accessories); if stock cannot cover it the submit is refused and the order stays `draft` | Refused submit, then a successful one | [flow.md §4.2](../docs/business/flow.md#42-states) |
| M4 | Report step | The technician reports output, not waste | Good quantity entered, waste computed against theoretical target | Step report with waste | [supply.md §8.2](../docs/business/supply.md#82-target-width-and-cut-pitch) |
| M5 | Step chaining | Accessory steps consume up to what the previous step reported | Accessory step capped by previous reported quantity | Capped report | [flow.md §4.3](../docs/business/flow.md#43-steps) |
| M6 | Cut conversion | Metres become bags | `theoretical_bags = finished_meter*1000/cut_pitch_mm` displays target and computes `% waste` (flags > 2%) | Report showing computed waste | [supply.md §8.2](../docs/business/supply.md#82-target-width-and-cut-pitch) |
| M7 | Accessory steps | Spout, handle, tag run after Gate 2 (`order_receivable = 0`) | Order spout → handle → tag; `tui_ngcs` requires spout | Accessory report | [supply.md §8.4](../docs/business/supply.md#84-accessories) |
| M8 | Kanban | The floor sees work, not money | One card per unskipped step; drag does not change quantity | Board with skipped steps absent | [supply.md §8.7](../docs/business/supply.md#87-kanban) |
| M9 | Rework | A finished step is never reopened | Rework is a new work order (`SX`) with a reason in `note` | New work order linked to the line | [supply.md §8.6](../docs/business/supply.md#86-rework) |
| M10 | Claim and notify | Technicians pick up work on a phone | The technician gets a Telegram message, opens the card from the link, claims/pauses/resumes/reports it; QLSX or Director can edit/complete any card | Phone screenshot of the message, the claimed card, and a paused card | [flow.md §4.4](business/flow.md#44-execution), [roles.md §4](../docs/business/roles.md#4-notes), [supply.md §8.7](../docs/business/supply.md#87-kanban) |

## delivery

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | Delivery note | Proof that goods left | At least one photo required to reach done | Rejected save with zero photos | [flow.md §6](../docs/business/flow.md#6-deliveries), [roles.md §4](../docs/business/roles.md#4-notes) |
| D2 | Delivery caps | Physical tolerance, not sloppy data | May exceed ordered up to `produced` (or `received` for trading/single_film); Gate 2 ensures full settlement before delivery confirmation | Over-cap above `produced`/`received` rejected | [flow.md §6](../docs/business/flow.md#6-deliveries) |
| D3 | Many deliveries | One order ships in parts | Several delivery notes per order | 3 notes, ledger sums them | [flow.md §6](../docs/business/flow.md#6-deliveries) |
| D4 | Overpayment refund | Customer is not charged for bags that never came | Excess `order_paid - amount_to_collect` refunded via `PC` (`customer_refund`), tool excluded | Refund voucher created and approved | [money.md §3](../docs/business/money.md#3-refunds-and-overpayments) |

## inventory

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth | Every movement is a row; balance is derived | Balance rebuilt from ledger equals displayed balance | [supply.md](business/supply.md#6-inventory) |
| I2 | Movement kinds | Every stock change has a reason | Ten kinds enforced by constraint | Rejected unknown kind | [glossary.md §14](../docs/business/glossary.md#14-stock-movement-kinds) |
| I3 | Manual adjustment | Counts drift, corrections stay visible | Adjustment always leaves a ledger row with an actor | Adjustment row | [supply.md §6](../docs/business/supply.md#6-inventory) |
| I4 | Print tool location | Know where the customer's tool is | Location change recorded; only last location kept | Print tool row after a move | [glossary.md §12](../docs/business/glossary.md#12-locations) |
| I5 | Scrap | Waste and scrap are two numbers, not one | One `scrap_in` per end-of-run weighing; a sale clears the workshop scrap balance via `adjustment` + `PT` (`scrap_sale`) | Ledger rows, then a zero balance after the sale | [supply.md §8.8](../docs/business/supply.md#88-waste-and-scrap), [supply.md §6.1](../docs/business/supply.md#61-scrap) |

## money

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Y1 | Receive money (`PT`) | Record customer payments and advances (`Payment Entry` shape) | `cash_voucher` (`receive`) + `cash_voucher_line` references one order (prepaid) or multiple orders (postpaid), or leaves `unallocated_amount` for later allocation | Posted `PT` with order references + unallocated remainder | [money.md §1.1](../docs/business/money.md#11-order-payment-and-references-payment-entry-shape), [§4](../docs/business/money.md#4-money-in-and-money-out) |
| Y2 | Unallocated advance | Track customer advances without a separate wallet table | `unallocated_amount = amount - sum(allocated_amount) >= 0`; accountant attaches new reference lines to open orders | Over-allocation above voucher `amount` rejected | [money.md §1.1](../docs/business/money.md#11-order-payment-and-references-payment-entry-shape) |
| Y3 | Two prepaid gates | Do not start work on an unpaid order or ship before full settlement | Gate 1: `order_paid = 0` blocks PO/work order/print dispatch; `order_paid > 0` proceeds. Gate 2: `order_receivable > 0` blocks accessory steps and delivery confirmation | Blocked at 0 paid; proceeds when paid > 0; blocked before delivery until `order_receivable = 0` | [money.md §1.2](../docs/business/money.md#12-payment-mode-and-the-two-prepaid-gates) |
| Y4 | Pay supplier (`PC`) | One voucher, one or many purchase/print documents | Partial payment allowed; never exceeds open payable | Over-payment rejected | [money.md §2](../docs/business/money.md#2-supplier-payables) |
| Y5 | Customer refund (`PC`) | Overpayment goes back with Director approval | Accountant creates `customer_refund` as `draft`, Director approves to `posted` (or Director creates as `posted` in 1 step) | Refund waiting for approval, then posted | [money.md §3](../docs/business/money.md#3-refunds-and-overpayments) |
| Y6 | Cancel voucher | Fix erroneous vouchers without negative numbers or hard deletes | Accountant or Director cancels (`posted → cancel`) with a reason in `change_log`; `order_paid` recomputes immediately | Cancelled voucher + updated `order_paid` | [money.md §4.1](../docs/business/money.md#41-states-and-approval-draft-posted-cancel) |
| Y7 | Receivables, payables, aging | Know who owes what | Reports from [money.md §8](../docs/business/money.md#8-reports) | Three reports exported | [money.md §8](../docs/business/money.md#8-reports) |
| Y8 | Invoice flag | Track, do not issue | Flag toggles on order and purchase order; no number, no date, no PDF | Toggled flag on order and purchase order | [money.md §7](../docs/business/money.md#7-invoices) |
| Y9 | Accounting-ready data | No migration when the accounting module arrives | Every field in [money.md §9](../docs/business/money.md#9-accounting-readiness) is stored and survives a round trip | Export of one month that maps to the listed books | [money.md §9](../docs/business/money.md#9-accounting-readiness) |

## unit

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | Accounting unit (`van_phat` / `blowing_machine`) | The machine keeps its own revenue and cost and splits monthly result 50/50 | Every movement, voucher, and document carries one `unit`; monthly report computes `unit_result` and settles via standard `PT`/`PC` vouchers tagged to `blowing_machine` | Unit report + `PT`/`PC` settlement vouchers | [unit.md](business/unit.md) |

## access

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Sign in | Phone number, lockout, audit | Lockout after failures; every attempt audited; the Director unlocks | 5 failed attempts → locked row, then the Director's unlock row | [roles.md §1](../docs/business/roles.md#1-roles-and-rank), [roles.md §5](../docs/business/roles.md#5-sign-in-and-lockout) |
| A2 | Permission matrix | One table decides every action | Matrix from [roles.md §2](../docs/business/roles.md#2-matrix) enforced in the service layer | Denied action returns 403 | [roles.md §2](../docs/business/roles.md#2-matrix) |
| A3 | Screen access | A role opens only its screens | Six screens gated per [roles.md §3](../docs/business/roles.md#3-screen-access) | Two roles, two sidebars, and the refusal page | [roles.md §3](../docs/business/roles.md#3-screen-access) |
| A4 | Own versus all | Sales sees only its own book | Sales cannot read another salesperson's order or price | Cross-read denied | [roles.md §4](../docs/business/roles.md#4-notes) |

## platform

| ID | Feature | Goal | Done when | See what | Doc |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Z1 | Sequences | Codes are gapless per prefix | `DH / PO / PN / PX / SX / IN / PT / PC` from one table | Two concurrent creates, no duplicate | [platform.md §1](../docs/business/platform.md#1-codes) |
| Z2 | Attachments | Photos and design files live outside the database | Upload, link to any entity, serve by key | Photo opens from the delivery | [glossary.md §1](../docs/business/glossary.md#1-core-entities) |
| Z3 | Change log | Who changed what, when | entity, field, before, after, actor, time | Log row after an edit | [platform.md §2](../docs/business/platform.md#2-change-log) |

## Build order

All six screens ship. Build them in this order; none is optional.

1. `platform` + `access` — nothing works without sign-in and codes
2. `catalog` — master data, including the pouch matrix
3. `sales` — the root document
4. `money` — `PT`/`PC` vouchers (`Payment Entry`) and order settlement
5. `purchase` + `inventory` — material in and stock ledger
6. `production` — the factory, both work order origins
7. `delivery` — goods out
8. `print` — silk dispatch
