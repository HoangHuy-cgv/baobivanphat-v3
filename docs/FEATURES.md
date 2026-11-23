# V3 features

One row per feature. `Goal` is why it exists. `Done when` is the end state a stranger can check.
`Doc` is the file that owns the rule. `Status` is `planned` until a browser spec asserts that row's
behavior, then `shipped`, with the spec paths under `tests/e2e/` in `Spec`, comma separated when a
row needs more than one. `pnpm check` fails when a status is neither value, when a shipped row names
a spec that does not exist, or when a spec on disk is named by no shipped row.

No row is implemented before its `Doc` section exists. No row is closed without the evidence
`AGENTS.md` asks for. Work that is not a feature row, with the count that keeps it open, lives in
[BACKLOG.md](BACKLOG.md).

The `product_group` rules of [supply.md](business/supply.md) and [catalog.md §4](business/catalog.md) own route/spec compatibility.

## Catalog

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | Partner master | One record per party, holding the customer role, the supplier role, or both, under one `DT` code | Create a partner once and it gets one five-digit `DT` code; a partner with both roles appears under both filters; identity fields are stored once and the role fields (payment mode, salesperson, supplier kind) per role; a new customer role starts `prepaid` and a `silk` supplier role is always `postpaid`; every edit writes one change-log row per changed field; a partner that leaves the active list is logged on the status field | [catalog.md §1](business/catalog.md), [money.md §1.2](business/money.md), [money.md §2](business/money.md) | shipped | tests/e2e/partner-master.spec.ts |
| C2 | Partner role authority | Authority follows the role flag, and a refusal is whole | A customer-owned field or the customer role needs the customer action; a supplier-owned field or the supplier role needs the supplier action; a save that touches a field the actor may not change stores nothing and returns 403; only the Director deactivates | [catalog.md §1](business/catalog.md), [roles.md §2](business/roles.md), [roles.md §4](business/roles.md) | shipped | tests/e2e/partner-authority.spec.ts |
| C3 | Product spec | Physical spec drives the factory, not the product name | Five pouch dimensions stored per [catalog.md §4](business/catalog.md), plus `size_class` and `colour` for stocked bags; custom items carry owning `customer_id`; a spec that breaks its group is refused whole; every accessory step is derived from `closure`, `handle_type` and `features`; catalog create/edit omits `material_spec` so `C4` BOM owns material composition | [catalog.md §2](business/catalog.md), [catalog.md §4](business/catalog.md), [ui-contract.md](designs/ui-contract.md) | shipped | tests/e2e/product-master.spec.ts |
| C4 | Product BOM | Material consumption per unit, separate from spec | Current BOM rows editable on the product (`change_log` records edits); the BOM unit follows the product group's unit and precision in [glossary.md §3](business/glossary.md) | [catalog.md §2.2](business/catalog.md) | shipped | tests/e2e/product-bom.spec.ts |
| C5 | Material master | Every purchasable input has an item, else stock cannot move | The material row carries the item id a purchase line links; every edit is logged; a role without the action is refused | [catalog.md §2](business/catalog.md), [supply.md §1.1](business/supply.md) | shipped | tests/e2e/material-master.spec.ts |
| C6 | Employee master | One person, at most one role | Hired with a name, a phone, and one assignable role, never the Director's chair; a role move and an offboard each write one change-log row; an inactive employee cannot sign in | [roles.md §1](business/roles.md) | shipped | tests/e2e/employee-master.spec.ts |
| C7 | Print tool master | Customer property with a last-known place | Four locations from [glossary.md §12](business/glossary.md); code supports `[A-Z0-9_-]` and is editable; no stock document; every edit is logged | [glossary.md §12](business/glossary.md), [catalog.md §3](business/catalog.md) | shipped | tests/e2e/print-tool-master.spec.ts |

## Quotations (`Xin giá`)

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Q1 | Create quotation request | Request pricing strictly for uncataloged / unpriced items across 1 group & 1 print type | Sales/Accountant/Director creates multi-line `pending_price` request (`BG-YYMM-NNN`), capturing `Đã có trục / Chưa có trục` + `Số màu` on `rotogravure`; adding line 1 locks other group chips | [flow.md §1](../docs/business/flow.md) | shipped | tests/e2e/quotations.spec.ts |
| Q2 | Workshop / Director pricing | Quote unit price, MOQ, cylinder price, and offset plate fee before SKU creation | `workshop_manager` or `director` enters line unit prices, `moq > 0`, and applicable cylinder/plate quote (`pending_price -> priced`), or rejects to `rejected` | [flow.md §1](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) | shipped | tests/e2e/quotations.spec.ts |
| Q3 | Convert quote to Product + Sales Order | `make_sales_order` bridges accepted quotes cleanly into catalog & `Đơn hàng` | `CONVERT_TO_ORDER` checks `qty >= moq` & active customer, creates customer-owned `Product` (`SP-NNNNN`) + `Draft` (`Chờ cọc`) `Đơn hàng` carrying one-time cylinder/plate fee, and marks quote `converted` | [flow.md §1.2](../docs/business/flow.md), [catalog.md §2](../docs/business/catalog.md) | shipped | tests/e2e/quotations.spec.ts |
| Q4 | Quote history isolation | Keep declined and expired quotes out of `Đơn hàng` | Rejected, expired (15-day), and cancelled requests remain in `Xin giá` history tabs without creating `DH` codes | [flow.md §1.2](../docs/business/flow.md) | planned | - |

## Sales (`Đơn hàng`)

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | Draft sales order (`Chờ cọc`) | Commercial orders strictly select existing catalog products within one group, print type, and customer ownership | `sales`/`accountant`/`director` creates multi-line `draft` (`Chờ cọc`) filtering catalog items to customer + bulk, decimal qty allowed on `kg`/`meter`, integer on `piece`; `workshop_manager` blocked `403`; the tool row (`Trục in` / `Khuôn in`) and the money rows follow [money.md §3.1](business/money.md) | [flow.md §2](../docs/business/flow.md) | shipped | tests/e2e/sales.spec.ts |
| S2 | Confirm & Gate 1 (`Chờ cọc → Đã chốt`) | Transition `draft → sale` only after commercial checks AND Gate 1 (`prepaid` deposit or `postpaid`) | Passes active customer, priced lines, `Thương hiệu` (bulk), design file (`no_print` exempt; `reprint` auto-resolves or accepts attach), AND the `prepaid` Gate 1 deposit in [money.md §3.2](business/money.md); opens `order_receivable` for both `prepaid` & `postpaid` | [flow.md §2.2](../docs/business/flow.md), [money.md §3](../docs/business/money.md) | shipped | tests/e2e/sales.spec.ts |
| S3 | Pre-child record lock | The first child PO, work order, print job, or delivery freezes the sales record | Accountant or Director edits confirmed `sale` before child docs with reason (`change_log`; `workshop_manager` switches `Tuyến` via `/route` before `PO`/`SX`); edits after child docs rejected (`line_locked_by_child`) | [flow.md §2.3](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) | planned | - |
| S4 | Intentional edit history | Only human edits are logged | A human edit with a reason stores the actor, the field, the value before and the value after; an automatic change writes no change_log row | [glossary.md §15](business/glossary.md) | shipped | tests/e2e/sales-edit-history.spec.ts |
| S5 | Cancel draft order | Close an unpaid draft `Đơn hàng` | `draft → cancel` (`order_paid === 0`); code not reused. The cancel service and order action exist; a browser spec is missing, so Status stays planned | [flow.md §2.1](../docs/business/flow.md) | planned | - |
| S6 | Cancel confirmed order | Only Director, and only when no child is live | Cancelled after the children are cancelled newest first. The cancel service and order action exist; a browser spec is missing, so Status stays planned | [flow.md §2.1](../docs/business/flow.md) | planned | - |
| S8 | Line quantity ledger | One place holds ordered/received/produced/delivered/remaining | All five derived, none typed by hand | [flow.md §2.4](../docs/business/flow.md) | planned | - |
| S9 | Automatic production settlement | The commercial basis switches from ordered to actual produced output automatically | As soon as a line reports terminal good output, `amount_to_collect` follows the produced quantity, with `ordered_qty` only while produced is zero; a short run bills short and an overrun bills the overrun, with no manual button | [flow.md §2.4](../docs/business/flow.md), [money.md §3](../docs/business/money.md) | shipped | tests/e2e/production-board.spec.ts |
| S10 | Spec snapshot on the line | A later product edit never moves an existing order | The line snapshots the spec and BOM it was created with; a later product or BOM edit changes no existing line | [catalog.md §2.2](../docs/business/catalog.md) | planned | - |
| S11 | Sales report | Know what each customer bought in a month | A `Báo cáo` view opens from `/sales` without a new nav hub and lists one row per customer for the chosen month with delivered quantity, revenue before VAT, VAT and total; every number comes from `delivery_done` `PX`; a customer with no delivery in the month has no row; `sales` sees only its own customers while director and accountant see all | [flow.md §2.5](business/flow.md), [roles.md §1](business/roles.md) | planned | - |

## Purchase

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | Multi-line `origin=order` `PO` links to one confirmed `sales_order` (from `/purchase` queue or `/sales` shortcut), carries fixed 8% VAT and `unit`, scopes `printed_film` by `(material_id, product_id)` with product-specific display name and isolated stock, or links `product_id` (`pouch`) with BOM suggestion editable for supplier MOQ | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P2 | Stock purchase | Replenish shared stock | Multi-line `origin=stock` `PO` carries no sales order (`material_id` or `product_id`), fixed 8% VAT, and a server-derived `unit`: film, pouch, accessory and packaging lines book to `van_phat`, resin and additive lines to `blowing_machine`, and a mixed stock `PO` is refused | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P3 | Material need & PO edit | Show the BOM need on creation and allow pre-receipt updates | Suggested quantities pre-filled from BOM (+2% on `printed_film`); accountant edits lines directly at create or updates unreceived `PO` qty/price with mandatory reason (`change_log`) | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P4 | Goods receipt | Received quantity enters stock and settles payable | Desktop `accountant`/`director` posts `receipt_done` in 1 step (or approves phone `receipt_draft`) with unit price locked to `PO`; records actual received qty (including roll variances) and allows `Chốt nhận đủ` on minor shortfalls (cancelling the unreceived remainder completely so payable settles strictly on actual received qty) | [supply.md §1.2](business/supply.md), [money.md §5](business/money.md) | shipped | tests/e2e/purchase.spec.ts |
| P5 | Supplier return | Wrong material goes back, payable shrinks | Warehouse drafts or Accountant posts via dedicated 540px `Phiếu trả hàng` drawer on Desktop with `Lý do trả` and mandatory R2 proof photo (`<= 5 MiB`); `receipt_done` reduces stock and parent `PO` payable | [supply.md §1.2](business/supply.md), [money.md §5](business/money.md) | shipped | tests/e2e/purchase.spec.ts |
| P6 | Computed PO status | Status follows receipts or manual short close | 1 of 2 received shows `partial_receipt`; `Chốt nhận đủ` cancels the unreceived remainder and closes to `received`; `PO` cancel blocked while `receipt_done` `PN` or posted `PC` allocations exist | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P7 | Stored purchase money | The drawer shows what the order holds, never a recomputation | The `PO` view drawer renders `subtotal`, `vat` and `amount` exactly as the purchase record holds them, so an order whose VAT is not 8% of its total still shows its own three amounts and no view re-derives one from another | [purchase.md](features/purchase.md), [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase-drawer-money.spec.ts |

## Print

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to Thanh Tùng across mixed orders | Accountant or Director creates `IN` on `/purchase` combining `tui_ngcs` (`piece`) and `single_film_pouch` (`kg`) orders, auto-filling `product.silk_print_price` from `/catalog` (`Nhỏ` 800, `Vừa` 900, `Lớn` 1.000 `đ/túi`) or manual per-kg price for `single_film_pouch` | [supply.md §3](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable A5 slip (`In`) lists every order, unit (`túi` / `kg`), and quantity | [supply.md §3](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R3 | Return | Goods come back in one or several deliveries | Accountant or Director records `returned_qty` and `damaged_qty` (`<= sent_qty`) per order line (entering manual `single_film_pouch` per-kg price before settlement if deferred) | [supply.md §3.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R4 | Write-off | Damaged print goods reduce stock with no payable | `damaged_qty > 0` posts `print_writeoff` row; stock drops; zero payable penalty on damaged qty | [supply.md §3.2](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R5 | Outstanding view | See all silk-screen orders in one newest-first list | `/purchase` `Gia công in lụa` tab lists all silk-screen orders newest-first with status, quantity, unit price, line total, and multi-select checkboxes (no search box, no sub-filter split) | [supply.md §3.1](business/supply.md), [ui-contract.md](designs/ui-contract.md) | shipped | tests/e2e/purchase.spec.ts |
| R6 | Print payable | The shop is paid from its open payables, ex-VAT, with no monthly statement | Payable opens ex-VAT (0%) on good `returned_qty` when return posts | [supply.md §3.2](business/supply.md), [money.md §5](business/money.md) | shipped | tests/e2e/purchase.spec.ts |

## Production

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One line, run size chosen by QLSX | A confirmed sales line opens one work order (`SX-YYMM-NNN`) with its product, route, and print type; several work orders on the same line is normal; the step plan freezes at creation | [flow.md §3](business/flow.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` names a stocked `Túi NGCS` product, carries no sales order, and its terminal `cut` posts `production_in` back into stock | [flow.md §3.1](business/flow.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M3 | Issue on approve | No negative stock | `Duyệt / Xuất vật tư` moves `draft` to `ready` and posts every BOM issue at once with no reservation; insufficient stock refuses the whole approve and the order stays `draft` | [flow.md §3.2](business/flow.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M4 | Report step | The workshop reports output and weighed scrap | One step reports its good output, its machine, and one scrap line per kind including an explicit zero; a missing weigh refuses the report | [supply.md §4.2](business/supply.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M5 | Step chaining | Accessory steps consume up to what the previous step reported | Accessory step capped by previous reported quantity | [flow.md §3](business/flow.md) | planned | - |
| M6 | Cut conversion | Metres become bags | `theoretical_bags = finished_meter*1000/cut_pitch_mm` displays target and computes `% waste` (flags > 2%) | [supply.md §4.2](business/supply.md) | planned | - |
| M7 | Accessory steps | Spout, handle, tag enforce Gate 2 (`order_receivable = 0`) | Order spout → handle → tag; `tui_ngcs` requires spout; an accessory report on a `prepaid` or `postpaid` order with a receivable under the delivered-quantity bill is refused `400 gate2_receivable_unpaid`, while `credit` orders, stock runs, `cut`, and `laminate` are never blocked | [flow.md §2.4](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M8 | Kanban | The floor sees work, not money | One board where no drag changes a quantity; M13 replaces its five state columns with three stage columns, one card per stage | [ui-contract.md](designs/ui-contract.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M9 | Rework | A finished step is never reopened | `Lên bù` on a done order opens a new `SX` on the same sales line with a required reason and its own BOM issue; the prior cut step is corrected down with `correct_step_report`, so summed `produced_qty` and finished stock never double-bill | [flow.md §3.2](business/flow.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M11 | Supplementary issue | A shortage never stops the run | While `ready` or `in_progress`, `Xuất bổ sung` posts one more `issue` row in the material's own unit and refuses it when stock cannot cover it | [flow.md §3.2](business/flow.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M12 | Close and unused return | Nothing stays out of the warehouse | `Đóng lệnh` runs once every step reported, posts one `issue_return` for the unused quantity of each material, and moves the order to `done` | [flow.md §3.2](business/flow.md), [production-api.md](tech/production-api.md) | shipped | tests/e2e/production-board.spec.ts |
| M13 | Production stage board | The floor sees work per stage, not per work order state | Board shows `Ghép màng`, `Cắt túi`, and `Phụ kiện` columns and no `Máy thổi` column; one card per stage with work, the same order code on every card of an order, an order in two columns at once, drafts hidden, and no start action or done column; one running output total per card fed by the accountant's day-end number with no per-day history; a card with no output in the waiting row and a card with output in the doing row; an explicit completion tick closes a stage and records one scrap weigh; `Phụ kiện` is one merged step targeted at the cut quantity, refuses an accessory total above cut, and holds a `prepaid` or `postpaid` order with a receivable under `Chờ tất toán` until zero while `credit` passes; the priority tag covers every card and pause drops every card to its waiting row under `Tạm dừng`; `accountant` may open and report but not create, approve, or close | [decisions.tsv](decisions.tsv), [production-api.md](tech/production-api.md), [production.md](features/production.md) | shipped | tests/e2e/production-board.spec.ts |

## Delivery

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| D1 | Delivery note | Proof that goods left | Warehouse, Accountant, or Director saves (`delivery_draft` + the paper slip photo at the [flow.md §4.1](business/flow.md) size limit); the document names the uploader, only that employee may replace the photo while `delivery_draft`, attaching the photo completes `delivery_done`, refused without it, and a `delivery_done` photo is never replaced or removed | [flow.md §4.1](business/flow.md), [roles.md §2](business/roles.md) | planned | - |
| D2 | Delivery caps & readiness | Physical tolerance + finished readiness | Remainder uses `settled_qty` (minus net delivered & non-return drafts); `Chờ giao` requires `in_returned_good_qty` / `produced_qty` so `PX` never bypasses `IN`/`SX`; `PX` for a `prepaid` or `postpaid` order requires every accessory step on the line done and `order_receivable = 0`; `PX` for a stock `Túi NGCS` or supplier-purchase line must deliver exactly `ordered_qty` | [flow.md §4.1](business/flow.md) | planned | - |
| D3 | Many deliveries | One order ships in parts | A stock `Túi NGCS` order and a supplier-purchase order carry exactly one `PX`; a production order may carry several whose delivered quantity sums to its produced quantity; `Phiếu thu hồi hàng` `is_return` reduces net delivered cleanly | [flow.md §4.1](business/flow.md), [flow.md §4.2](business/flow.md) | planned | - |
| D4 | Overpayment refund | Customer is not charged for bags that never came | Excess `order_paid - amount_to_collect` (`Cần hoàn khách`) refunded via Director-approved `PC` (`customer_refund`) or `PT` cancel/re-allocation | [money.md §4](business/money.md) | planned | - |

## Inventory

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth per item and warehouse | Every movement is one signed row keyed by item × warehouse (`van_phat` or `blowing_machine`, independent, no transfer move); balance is derived; a zero balance stays visible and sorts below the stocked rows; `min_stock` is a nullable threshold per item × warehouse | [supply.md §2](business/supply.md), [inventory-api.md](tech/inventory-api.md) | shipped | tests/e2e/inventory.spec.ts |
| I2 | Movement kinds | Every stock change has a reason | Canonical kinds enforced by constraint (including `production_in`) | [glossary.md §14](business/glossary.md) | planned | - |
| I3 | Manual adjustment | Counts drift, corrections stay visible | A count is optional and never scheduled: `accountant` or `director` enters the observed quantity on `/inventory` and `POST /api/inventory/adjust` (`record_stock_adjustment`) stores one `stock_adjustment` row plus exactly one signed `adjustment` ledger row carrying ledger balance, counted balance, signed difference, and a `KK-YYMM-NNN` code, moving no price; a zero difference is refused; a printed-film pair is countable like any other item | [supply.md §2](business/supply.md), [inventory-api.md](tech/inventory-api.md) | shipped | tests/e2e/inventory.spec.ts |
| I5 | Scrap | Waste and scrap are two numbers, not one | One `scrap_in` per end-of-run weighing, carrying the warehouse of the unit that produced it and reporting in that warehouse's group; selling scrap deducts exactly the kilograms sold through one `adjustment` row and pairs one `PT` (`scrap_sale`) for the cash received, and the unsold kilograms stay in that warehouse | [supply.md §2](business/supply.md) | planned | - |

## Money

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Y1 | Receive money (`PT`) | Record customer payments and advances (`Payment Entry` shape) | `cash_voucher` (`receive`) + `cash_voucher_line` references one order (prepaid, including `draft`) or multiple orders (postpaid), or leaves `unallocated_amount` for later allocation | [money.md §1.1](business/money.md), [§4](business/money.md) | planned | - |
| Y2 | Unallocated advance | Track customer advances without a separate wallet table | `unallocated_amount = amount - sum(allocated_amount) - sum(refund_lines_on_pt) >= 0`, where a refund line subtracts whether it is `posted` or `unapproved`; Accountant/Director attaches new reference lines to open orders | [money.md §1.2](business/money.md) | planned | - |
| Y3 | Two prepaid gates | Do not start work on an unpaid order, and do not fit accessories before settlement | Gate 1 and Gate 2 are the two [money.md §3](business/money.md) gates: no work before the deposit, no accessory step before the receivable clears | [money.md §3](business/money.md) | planned | - |
| Y4 | Pay supplier (`PC`) | One voucher, one or many purchase/print documents | Partial payment allowed; never exceeds open payable; an accountant `PC` lands `unapproved` and moves no total until the Director approves it to `posted`, while the Director's own payment posts at once | [money.md §2](business/money.md), [money.md §2.1](business/money.md) | planned | - |
| Y5 | Customer refund (`PC`) | Overpayment goes back with Director approval | Accountant creates `customer_refund` as `unapproved`, Director approves to `posted` (or Director creates as `posted` in 1 step); the refund guard counts posted and unapproved refunds | [money.md §2.1](business/money.md), [money.md §4](business/money.md) | planned | - |
| Y6 | Cancel voucher | Fix erroneous vouchers without negative numbers or hard deletes | Accountant or Director cancels (`posted → cancel`) with a reason in `change_log` (forbidden in `Máy thổi` settled months & on settlement vouchers) | [money.md §2](business/money.md) | planned | - |
| Y7 | Receivables | Know who owes what | `Phải thu` groups a partner's live orders and shows `Tổng phát sinh`, `Đã thu`, and `Còn phải thu`; a dual-role partner is never netted; each open debt shows the number of days owed and the oldest debt sorts first; no aging buckets | [money.md §1.6](business/money.md) | planned | - |
| Y8 | Invoice flag | Track, do not issue | Flag toggles on order and purchase order (`accountant`/`director` only); no number, no date, no PDF | [glossary.md §10](business/glossary.md) | planned | - |
| Y9 | Accounting-ready data | No migration when the accounting module arrives | Every field in `money.md §1` is stored (`employee_id` included for `salary`) and survives a round trip | [money.md §1](business/money.md) | planned | - |
| Y10 | Tài chính & Máy thổi screens | Two hubs to read cash ledger, receivables, payables, accounts, and blowing machine | `/money` opens on `Sổ quỹ` with 4 single-label KPI cards (`Sổ quỹ`, `Phải thu`, `Còn phải trả`, `Tài khoản`) and single `Lập phiếu` CTA; `Phải thu` has expandable rows and invoice toggle; standalone `/blowing` hub tracks blowing machine revenue, costs, monthly result, and fund; `sales` and `warehouse` get refusal on both; `?status=draft` opens `Sổ quỹ` with `Nháp` pressed | [money.md §1](business/money.md), [ui-contract.md](designs/ui-contract.md) | shipped | tests/e2e/money.spec.ts |
| Y11 | Spend before approval | An accountant's payment moves no money until the Director approves it | An accountant `PC` lands `unapproved` and no total, fund, result, or receivable moves until the Director approves it to `posted`; `unapproved` is immutable in amount, party, account, unit, and allocation, corrected only by a Director cancel with a reason and a new voucher; the Director's own `PC` posts at once; month close refuses while an `unapproved` voucher is dated in the month; the refund guard counts posted and unapproved refunds | [money.md §2.1](business/money.md), [roles.md §2](business/roles.md) | planned | - |

## Unit

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| U1 | Accounting unit (`van_phat` / `blowing_machine`) | Blowing machine tracks own operating revenue/cost & `Quỹ Máy thổi`, sharing cash accounts | Monthly operating P&L is **accrual** (invoiced film sales minus invoiced costs); [money.md §6](business/money.md) owns the split. Month close stores and locks the numbers with no cash voucher; payout (profit) and contribution (loss) are separate cash events *(UI shows live fund/monthly figures; the `Chia 50/50` settlement CTA is deferred until the tab is in daily use)* | [money.md §6](business/money.md), [blowing-settlement.md](tech/blowing-settlement.md) | planned | - |

## Access

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Sign in | Phone number, lockout, audit | Lockout after failures; every attempt audited; Director unlocks | [roles.md §3](business/roles.md) | shipped | tests/e2e/first-sign-in.spec.ts, tests/e2e/sign-in-lockout.spec.ts |
| A2 | Permission matrix | One table decides every action | Matrix from [roles.md §2](business/roles.md) enforced in service layer `allowed()` (`workshop_manager` prices `Xin giá`, excluded from `Đơn hàng` edits; `sales` excluded from `PX`; `warehouse` excluded from `IN`). The service exists; no browser spec covers the whole matrix, so Status stays planned | [roles.md §2](business/roles.md) | planned | - |
| A3 | Screen access | A role opens only its screens | Every mounted screen opens only for the roles in [roles.md §3](business/roles.md); `Sản xuất` (`/production`) is mounted for `director`, `workshop_manager` and `accountant` and refuses the other two roles | [roles.md §3](business/roles.md) | shipped | tests/e2e/catalog-screen-access.spec.ts, tests/e2e/production-board.spec.ts |
| A4 | Own versus all | Sales sees only its own book | Sales sees only `salesperson_id === me.id` on `Đối tác`, `Xin giá` & `Đơn hàng` | [roles.md §2](business/roles.md) | planned | - |

## Platform

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Z1 | Sequences | Codes are gapless per prefix | `BG / DH / PO / PN / PX / SX / IN / PT / PC` from one table | [glossary.md §15](business/glossary.md) | planned | - |
| Z2 | Attachments | Photos and design files live outside the database | Uploads use the [flow.md §4.1](business/flow.md) size limit (`PX` proof photo, return photo, placeholder design filename `design_file_key` until R2 upload pipeline lands) | [glossary.md §1](../docs/business/glossary.md) | planned | - |
| Z3 | Change log | Who changed what, when | `entity`, `field`, `before`, `after`, `actor`, `time` (supplier/price entries redacted from `sales` and `workshop_manager`). `recordFields` writes the log; a browser spec for this row, including the redaction rule, is missing, so Status stays planned | [glossary.md §15](../docs/business/glossary.md) | planned | - |

## Build order


Target shape: eight Desktop hubs (`catalog` `Danh mục`, `quotations` `Xin giá`, `sales` `Đơn hàng`, `purchase` `Mua hàng`, `inventory` `Kho`, `production` `Sản xuất`, `money` `Tài chính`, `blowing` `Máy thổi`), and footer `/me` (`Công và lương`). Catalog, quotations, sales, purchase, inventory, production, money, and blowing are mounted; `/me` is a Stage 1 stub; the sales report is not built:


1. `platform` + `access`: sign-in, shared UI kit, shell, and role gates
2. `catalog`: master data, including customer ownership (`customer_id`) & `sales` own `Đối tác` scoping
3. `quotations` + `sales`: `Xin giá` (`BG`, pricing + MOQ + conversion) then `Đơn hàng` (`DH` root hub, `Chờ cọc` then Gate 1 then `Chốt đơn`, `Tuyến` routing)
4. `money` + `blowing`: `PT`/`PC` (`Payment Entry`), order settlement, `Hoàn khách`, `Tài khoản`, `Máy thổi` 50/50
5. `purchase`: `Mua hàng` (`/purchase`: `PO`, `PN`, dedicated `Phiếu trả hàng` drawer with R2 photo, `IN` silk subcontracting using `product.silk_print_price`, and `Còn phải trả` wiring)
6. `inventory`: `Kho` (`/inventory`: stock balances, stock card, direct count; `PX` deliveries and scrap sale stay open, tracked in [BACKLOG.md](BACKLOG.md))
7. `production`: workshop Kanban/SX (`Lệnh sản xuất`), auto-settlement
8. `me` + `/` landing: personal `Công và lương` and role-scoped landing strip
