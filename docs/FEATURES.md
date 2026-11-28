# V3 features

One row per feature. `Goal` is why it exists. `Done when` is the end state a stranger can check.
`Doc` is the file that owns the rule. A row is carried by `Spec` paths under `tests/e2e/` or `Unit` paths
under `src/`, comma separated when needed. Every named carrier must exist and carry the row's `@<ID>` tag.
A unit-only row explains why it has no screen in `Why no UI`. `pnpm check` fails when both carrier cells
are empty, when a named carrier is missing, or when its tag is missing. The matching tag token
marks the tests for that row. Work without a passing test stays in [BACKLOG.md](BACKLOG.md), not here.

The `product_group` rules of [supply.md](business/supply.md) and [catalog.md §4](business/catalog.md) own route/spec compatibility.

## Catalog

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | Partner master | One record per party, holding the customer role, the supplier role, or both, under one `DT` code | Create a partner once and it carries one five-digit `DT` code, with identity fields stored once and the role fields per role; a new customer role starts `prepaid` and a `silk` supplier role is always `credit`; every edit writes one change-log row per changed field. | [catalog.md §1](business/catalog.md), [money.md §1.2](business/money.md), [money.md §2](business/money.md) | tests/e2e/partner-master.spec.ts |
| C2 | Partner role authority | Authority follows the role flag, and a refusal is whole | A customer-owned field or the customer role needs the customer action; a supplier-owned field or the supplier role needs the supplier action; a save that touches a field the actor may not change stores nothing and returns 403; only the Director deactivates | [catalog.md §1](business/catalog.md), [roles.md §2](business/roles.md), [roles.md §4](business/roles.md) | tests/e2e/partner-authority.spec.ts |
| C3 | Product spec | Physical spec drives the factory, not the product name | Five pouch dimensions stored per [catalog.md §4](business/catalog.md), plus `size_class` and `colour` for stocked bags; custom items carry owning `customer_id`; a spec that breaks its group is refused whole; every accessory step is derived from `closure`, `handle_type` and `features`; catalog create/edit omits `material_spec` so `C4` BOM owns material composition | [catalog.md §2](business/catalog.md), [catalog.md §4](business/catalog.md), [module-spec.md §3](tech/module-spec.md) | tests/e2e/product-master.spec.ts |
| C4 | Product BOM | Material consumption per unit, separate from spec | Current BOM rows editable on the product (`change_log` records edits); the BOM unit follows the product group's unit and precision in [glossary.md §3](business/glossary.md) | [catalog.md §2.2](business/catalog.md) | tests/e2e/product-bom.spec.ts |
| C5 | Material master | Every purchasable input has an item, else stock cannot move | The material row carries the item id a purchase line links; every edit is logged; a role without the action is refused | [catalog.md §2](business/catalog.md), [supply.md §1.1](business/supply.md) | tests/e2e/material-master.spec.ts |
| C6 | Employee master | One person, at most one role | Hired with a name, a phone, and one assignable role, never the Director's chair; a role move and an offboard each write one change-log row; an inactive employee cannot sign in | [roles.md §1](business/roles.md) | tests/e2e/employee-master.spec.ts |
| C7 | Print tool master | Customer property with a last-known place | Four locations from [glossary.md §12](business/glossary.md); code supports `[A-Z0-9_-]` and is editable; no stock document; every edit is logged | [glossary.md §12](business/glossary.md), [catalog.md §3](business/catalog.md) | tests/e2e/print-tool-master.spec.ts |

## Quotations (`Xin giá`)

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Q1 | Create quotation request | Request pricing strictly for uncataloged / unpriced items across 1 group & 1 print type | Sales/Accountant/Director creates multi-line `pending_price` request (`BG-YYMM-NNN`), capturing `Đã có trục / Chưa có trục` + `Số màu` on `rotogravure`; the pouch spec chips and auto-defaults follow [catalog.md §4](business/catalog.md); adding line 1 locks other group chips | [flow.md §1](../docs/business/flow.md), [catalog.md §4](business/catalog.md) | tests/e2e/quotations.spec.ts |
| Q2 | Workshop / Director pricing | Quote unit price, MOQ, cylinder price, and offset plate fee before SKU creation | `workshop_manager` or `director` enters line unit prices, `moq > 0`, and applicable cylinder/plate quote (`pending_price -> priced`), or rejects to `rejected` | [flow.md §1](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) | tests/e2e/quotations.spec.ts |
| Q3 | Convert quote to Product + Sales Order | `make_sales_order` bridges accepted quotes cleanly into catalog & `Đơn hàng` | `CONVERT_TO_ORDER` checks `qty >= moq` & active customer, creates `Product` (`SP-NNNNN`), customer-owned for `laminated_pouch`/`laminated_roll` and shared (`customer_id = null`) for `single_film_pouch`, plus a `Draft` (`Chờ cọc`) `Đơn hàng` carrying one-time cylinder/plate fee, and marks quote `converted` | [flow.md §1.2](../docs/business/flow.md), [catalog.md §2](../docs/business/catalog.md) | tests/e2e/quotations.spec.ts |

## Sales (`Đơn hàng`)

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | Draft sales order (`Chờ cọc`) | Commercial orders strictly select existing catalog products within one group, print type, and customer ownership | `sales`/`accountant`/`director` creates multi-line `draft` (`Chờ cọc`) filtering catalog items to customer + bulk, decimal qty allowed on `kg`/`meter`, integer on `piece`; `workshop_manager` blocked `403`; the tool row (`Trục in` / `Khuôn in`) and the money rows follow [money.md §3.1](business/money.md) | [flow.md §2](../docs/business/flow.md) | tests/e2e/sales.spec.ts |
| S2 | Confirm & Gate 1 (`Chờ cọc → Đã chốt`) | Transition `draft → sale` only after commercial checks AND Gate 1 (`prepaid` deposit or `postpaid`) | Passes active customer, priced lines, `Thương hiệu` (bulk), design file (`no_print` exempt; `reprint` auto-resolves or accepts attach), AND the `prepaid` Gate 1 deposit in [money.md §3.2](business/money.md); opens `order_receivable` for `prepaid`, `postpaid`, and `credit` | [flow.md §2.2](../docs/business/flow.md), [money.md §3](../docs/business/money.md) | tests/e2e/sales.spec.ts |
| S4 | Intentional edit history | Only human edits are logged | A human edit with a reason stores the actor, the field, the value before and the value after; an automatic change writes no change_log row | [glossary.md §15](business/glossary.md) | tests/e2e/sales-edit-history.spec.ts |
| S9 | Automatic production settlement | The commercial basis switches from ordered to actual produced output automatically | As soon as a line reports terminal good output, `amount_to_collect` follows the produced quantity, with `ordered_qty` only while produced is zero; a short run bills short and an overrun bills the overrun, with no manual button | [flow.md §2.4](../docs/business/flow.md), [money.md §3](../docs/business/money.md) | tests/e2e/production-board.spec.ts |

## Purchase

| ID | Feature | Goal | Done when | Doc | Spec | Unit | Why no UI |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | Multi-line `origin=order` `PO` links to one confirmed `sales_order` (from `/purchase` queue or `/sales` shortcut), carries fixed 8% VAT and `unit`, scopes `printed_film` by `(material_id, product_id)` with product-specific display name and isolated stock, or links `product_id` (`pouch`) with BOM suggestion editable for supplier MOQ | [supply.md §1.1](business/supply.md) | tests/e2e/purchase.spec.ts |
| P2 | Stock purchase | Replenish shared stock | Multi-line `origin=stock` `PO` carries no sales order (`material_id` or `product_id`), fixed 8% VAT, and a server-derived `unit`: film, accessory and packaging lines book to `van_phat`, resin and additive lines to `blowing_machine`, and a mixed stock `PO` is refused | [supply.md §1.1](business/supply.md) | | src/modules/purchase/service/purchase.test.ts | The service derives the stock warehouse and refuses mixed or declared units, with no screen of its own. |
| P3 | Material need & PO edit | Show the BOM need on creation and allow pre-receipt updates | Suggested quantities pre-filled from BOM (+2% on `printed_film`); accountant edits lines directly at create or updates unreceived `PO` qty/price only with a mandatory reason | [supply.md §1.1](business/supply.md) | tests/e2e/purchase.spec.ts |
| P4 | Goods receipt | Received quantity enters stock and settles payable | Desktop `accountant`/`director` posts `receipt_done` in 1 step (or approves a `receipt_draft` the warehouse saved) with unit price locked to `PO`; records actual received qty (including roll variances) and allows `Chốt nhận đủ` on minor shortfalls (cancelling the unreceived remainder completely so payable settles strictly on actual received qty) | [supply.md §1.2](business/supply.md), [money.md §5](business/money.md) | tests/e2e/purchase.spec.ts |
| P5 | Supplier return | Wrong material goes back, payable shrinks | Warehouse drafts or Accountant posts via dedicated 540px `Phiếu trả hàng` drawer on Desktop with `Lý do trả` and mandatory R2 proof photo (`<= 5 MiB`); `receipt_done` reduces stock and parent `PO` payable | [supply.md §1.2](business/supply.md), [money.md §5](business/money.md) | tests/e2e/purchase.spec.ts |
| P6 | Computed PO status | Status follows receipts or manual short close | 1 of 2 received shows `partial_receipt`; `Chốt nhận đủ` cancels the unreceived remainder and closes to `received`; `PO` cancel blocked while `receipt_done` `PN` or posted `PC` allocations exist | [supply.md §1.1](business/supply.md) | tests/e2e/purchase.spec.ts |
| P7 | Stored purchase money | The drawer shows what the order holds, never a recomputation | The `PO` view drawer renders `subtotal`, `vat` and `amount` exactly as the purchase record holds them, so an order whose VAT is not 8% of its total still shows its own three amounts and no view re-derives one from another | [supply.md §1.1](business/supply.md) | tests/e2e/purchase-drawer-money.spec.ts |

## Print

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to Thanh Tùng across mixed orders | Accountant or Director creates `IN` on `/purchase` combining `tui_ngcs` (`piece`) and `single_film_pouch` (`kg`) orders, auto-filling `product.silk_print_price` from `/catalog` (`Nhỏ` 800, `Vừa` 900, `Lớn` 1.000 `đ/túi`) or manual per-kg price for `single_film_pouch` | [supply.md §3](business/supply.md) | tests/e2e/purchase.spec.ts |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable A5 slip (`In`) lists every order, unit (`túi` / `kg`), and quantity | [supply.md §3](business/supply.md) | tests/e2e/purchase.spec.ts |
| R3 | Return | Goods come back in one or several deliveries | Accountant or Director records `returned_qty` and `damaged_qty` (`<= sent_qty`) per order line (entering manual `single_film_pouch` per-kg price before settlement if deferred) | [supply.md §3.1](business/supply.md) | tests/e2e/purchase.spec.ts |
| R4 | Write-off | Damaged print goods reduce stock with no payable | `damaged_qty > 0` posts `print_writeoff` row; stock drops; zero payable penalty on damaged qty | [supply.md §3.2](business/supply.md) | tests/e2e/purchase.spec.ts |
| R5 | Outstanding view | See all silk-screen orders in one newest-first list | `/purchase` `Gia công in lụa` tab lists all silk-screen orders newest-first with status, quantity, unit price, line total, and multi-select checkboxes (no sub-filter split) | [supply.md §3.1](business/supply.md), [module-spec.md §3](tech/module-spec.md) | tests/e2e/purchase.spec.ts |
| R6 | Print payable | The shop is paid from its open payables, ex-VAT, with no monthly statement | Payable opens ex-VAT (0%) on good `returned_qty` when return posts | [supply.md §3.2](business/supply.md), [money.md §5](business/money.md) | tests/e2e/purchase.spec.ts |

## Production

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One line, run size chosen by QLSX | A confirmed sales line opens one work order (`SX-YYMM-NNN`) with its product, route, and print type; several work orders on the same line is normal; the step plan freezes at creation | [flow.md §3](business/flow.md) | tests/e2e/production-board.spec.ts |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` names a stocked `Túi NGCS` product, carries no sales order, and its terminal `cut` posts `production_in` back into stock | [flow.md §3.1](business/flow.md) | tests/e2e/production-board.spec.ts |
| M3 | Issue on approve | No negative stock | `Duyệt / Xuất vật tư` moves `draft` to `ready` and posts every BOM issue at once with no reservation; insufficient stock refuses the whole approve and the order stays `draft` | [flow.md §3.2](business/flow.md) | tests/e2e/production-board.spec.ts |
| M7 | Accessory steps | Spout, handle, tag enforce Gate 2 (`order_receivable = 0`) | Order spout → handle → tag; `tui_ngcs` requires spout; an accessory report on a `prepaid` or `postpaid` order with a receivable under the delivered-quantity bill is refused `400 gate2_receivable_unpaid`, while `credit` orders, stock runs, `cut`, and `laminate` are never blocked | [flow.md §2.4](business/flow.md) | tests/e2e/production-board.spec.ts |
| M9 | Rework | A finished step is never reopened | `Lên bù` on a done order opens a new `SX` on the same sales line with a required reason and its own BOM issue; the prior cut step is corrected down with `correct_step_report`, so summed `produced_qty` and finished stock never double-bill | [flow.md §3.2](business/flow.md) | tests/e2e/production-board.spec.ts |
| M11 | Supplementary issue | A shortage never stops the run | While `ready` or `in_progress`, `Xuất bổ sung` posts one more `issue` row in the material's own unit and refuses it when stock cannot cover it | [flow.md §3.2](business/flow.md) | tests/e2e/production-board.spec.ts |
| M12 | Close and unused return | Nothing stays out of the warehouse | `Đóng lệnh` runs once every step reported, posts one `issue_return` for the unused quantity of each material, and moves the order to `done` | [flow.md §3.2](business/flow.md) | tests/e2e/production-board.spec.ts |
| M13 | Production stage board | The floor sees work per stage, not per work order state | `/production` shows the three stage columns, one card per stage with work, drafts hidden, and the accountant's day-end number as each card's running output. A completion tick closes a stage with one scrap weigh, `Phụ kiện` holds a `prepaid` or `postpaid` order under `Chờ tất toán` until its receivable is zero, and pause drops every card to `Tạm dừng`. | [flow.md §3.3](business/flow.md) | tests/e2e/production-board.spec.ts |

## Inventory

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth per item and warehouse | Every movement is one signed row keyed by item × warehouse (`van_phat` or `blowing_machine`, independent, no transfer move); balance is derived; a zero balance stays visible and sorts below the stocked rows; `min_stock` is a nullable threshold per item × warehouse | [supply.md §2](business/supply.md) | tests/e2e/inventory.spec.ts |
| I3 | Manual adjustment | Counts drift, corrections stay visible | A count is optional and never scheduled: `accountant` or `director` enters the observed quantity on `/inventory` and `POST /api/inventory/adjust` (`record_stock_adjustment`) stores one `stock_adjustment` row plus exactly one signed `adjustment` ledger row carrying ledger balance, counted balance, signed difference, and a `KK-YYMM-NNN` code, moving no price; a zero difference is refused; a printed-film pair is countable like any other item | [supply.md §2](business/supply.md) | tests/e2e/inventory.spec.ts |
| D1 | Delivery note (`PX`) | Finished goods leave the factory against the order, with the readiness guards and the signed slip on file | `/inventory?view=delivery` shows each `sale` order whose line still has a deliverable quantity, one draft note for a stock or supplier-purchase order and several for a production order whose delivered total sums to its produced quantity; a `prepaid` or `postpaid` order waits for payment, an open silk print job blocks, and a needed accessory step blocks; confirming a draft with its `<= 5 MiB` signed-slip photo deducts stock, writes the delivered ledger, reads the photo back, and the order leaves `Chờ giao` once `full` | [flow.md §4](business/flow.md), [supply.md §3.2](business/supply.md) | tests/e2e/delivery.spec.ts |

## Money

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Y10 | Tài chính & Máy thổi screens | Two hubs to read cash ledger, receivables, payables, accounts, and blowing machine | `/money` opens on `Sổ quỹ` with four KPI cards and one `Lập phiếu` action, `Phải thu` expands each open debt with its days owed oldest first, and `/blowing` tracks blowing revenue, cost, monthly result and fund; `sales` and `warehouse` are refused both screens. | [money.md §1](business/money.md), [module-spec.md §3](tech/module-spec.md) | tests/e2e/money.spec.ts |
| Y11 | Blowing documents and derived close | Close Máy thổi from its own output, film sales, and expense vouchers | `/blowing` records one `production_in` in `blowing_machine` and no `van_phat` row, posts one 8% VAT film sale to each buyer with the partner rule, stores four separate expense vouchers, derives close revenue and cost from posted month documents while ignoring typed totals, and refuses locked-month mutations with `settled_month_locked`. | [money.md §6](business/money.md), [blowing-settlement.md](tech/blowing-settlement.md) | tests/e2e/blowing-month-close.spec.ts |

## Access

| ID | Feature | Goal | Done when | Doc | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Sign in | Phone number, lockout, audit | Lockout after failures; every attempt audited; Director unlocks | [roles.md §3](business/roles.md) | tests/e2e/first-sign-in.spec.ts, tests/e2e/sign-in-lockout.spec.ts |
| A3 | Screen access | A role opens only its screens | Every mounted screen opens only for the roles in [roles.md §3](business/roles.md); `Sản xuất` (`/production`) is mounted for `director`, `workshop_manager` and `accountant` and refuses the other two roles | [roles.md §3](business/roles.md) | tests/e2e/catalog-screen-access.spec.ts, tests/e2e/production-board.spec.ts |
