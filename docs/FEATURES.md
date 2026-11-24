# V3 features

One row per feature. `Goal` is why it exists. `Done when` is the end state a stranger can check.
`Doc` is the file that owns the rule. Only a behavior a browser spec asserts has a row, so every row
is `shipped`, with the spec paths under `tests/e2e/` in `Spec`, comma separated when a row needs more
than one. `pnpm check` fails when a row's status is not `shipped`, when a shipped row names a spec
that does not exist, when a spec on disk is named by no shipped row, or when a shipped row's id is not
a `@<ID>` tag on a test in each spec it names. The tag is what makes `--grep "@<ID>"` run exactly that
row. Work without a passing spec stays in [BACKLOG.md](BACKLOG.md), not here.

No row is implemented before its `Doc` section exists. No row is closed without the evidence
`AGENTS.md` asks for.

The `product_group` rules of [supply.md](business/supply.md) and [catalog.md §4](business/catalog.md) own route/spec compatibility.

## Catalog

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | Partner master | One record per party, holding the customer role, the supplier role, or both, under one `DT` code | Create a partner once and it gets one five-digit `DT` code; a partner with both roles appears under both filters; identity fields are stored once and the role fields (payment mode, salesperson, supplier kind) per role; a new customer role starts `prepaid` and a `silk` supplier role is always `credit`; every edit writes one change-log row per changed field; a partner that leaves the active list is logged on the status field | [catalog.md §1](business/catalog.md), [money.md §1.2](business/money.md), [money.md §2](business/money.md) | shipped | tests/e2e/partner-master.spec.ts |
| C2 | Partner role authority | Authority follows the role flag, and a refusal is whole | A customer-owned field or the customer role needs the customer action; a supplier-owned field or the supplier role needs the supplier action; a save that touches a field the actor may not change stores nothing and returns 403; only the Director deactivates | [catalog.md §1](business/catalog.md), [roles.md §2](business/roles.md), [roles.md §4](business/roles.md) | shipped | tests/e2e/partner-authority.spec.ts |
| C3 | Product spec | Physical spec drives the factory, not the product name | Five pouch dimensions stored per [catalog.md §4](business/catalog.md), plus `size_class` and `colour` for stocked bags; custom items carry owning `customer_id`; a spec that breaks its group is refused whole; every accessory step is derived from `closure`, `handle_type` and `features`; catalog create/edit omits `material_spec` so `C4` BOM owns material composition | [catalog.md §2](business/catalog.md), [catalog.md §4](business/catalog.md), [module-spec.md §3](tech/module-spec.md) | shipped | tests/e2e/product-master.spec.ts |
| C4 | Product BOM | Material consumption per unit, separate from spec | Current BOM rows editable on the product (`change_log` records edits); the BOM unit follows the product group's unit and precision in [glossary.md §3](business/glossary.md) | [catalog.md §2.2](business/catalog.md) | shipped | tests/e2e/product-bom.spec.ts |
| C5 | Material master | Every purchasable input has an item, else stock cannot move | The material row carries the item id a purchase line links; every edit is logged; a role without the action is refused | [catalog.md §2](business/catalog.md), [supply.md §1.1](business/supply.md) | shipped | tests/e2e/material-master.spec.ts |
| C6 | Employee master | One person, at most one role | Hired with a name, a phone, and one assignable role, never the Director's chair; a role move and an offboard each write one change-log row; an inactive employee cannot sign in | [roles.md §1](business/roles.md) | shipped | tests/e2e/employee-master.spec.ts |
| C7 | Print tool master | Customer property with a last-known place | Four locations from [glossary.md §12](business/glossary.md); code supports `[A-Z0-9_-]` and is editable; no stock document; every edit is logged | [glossary.md §12](business/glossary.md), [catalog.md §3](business/catalog.md) | shipped | tests/e2e/print-tool-master.spec.ts |

## Quotations (`Xin giá`)

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Q1 | Create quotation request | Request pricing strictly for uncataloged / unpriced items across 1 group & 1 print type | Sales/Accountant/Director creates multi-line `pending_price` request (`BG-YYMM-NNN`), capturing `Đã có trục / Chưa có trục` + `Số màu` on `rotogravure`; adding line 1 locks other group chips | [flow.md §1](../docs/business/flow.md) | shipped | tests/e2e/quotations.spec.ts |
| Q2 | Workshop / Director pricing | Quote unit price, MOQ, cylinder price, and offset plate fee before SKU creation | `workshop_manager` or `director` enters line unit prices, `moq > 0`, and applicable cylinder/plate quote (`pending_price -> priced`), or rejects to `rejected` | [flow.md §1](../docs/business/flow.md), [roles.md §2](../docs/business/roles.md) | shipped | tests/e2e/quotations.spec.ts |
| Q3 | Convert quote to Product + Sales Order | `make_sales_order` bridges accepted quotes cleanly into catalog & `Đơn hàng` | `CONVERT_TO_ORDER` checks `qty >= moq` & active customer, creates `Product` (`SP-NNNNN`), customer-owned for `laminated_pouch`/`laminated_roll` and shared (`customer_id = null`) for `single_film_pouch`, plus a `Draft` (`Chờ cọc`) `Đơn hàng` carrying one-time cylinder/plate fee, and marks quote `converted` | [flow.md §1.2](../docs/business/flow.md), [catalog.md §2](../docs/business/catalog.md) | shipped | tests/e2e/quotations.spec.ts |

## Sales (`Đơn hàng`)

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| S1 | Draft sales order (`Chờ cọc`) | Commercial orders strictly select existing catalog products within one group, print type, and customer ownership | `sales`/`accountant`/`director` creates multi-line `draft` (`Chờ cọc`) filtering catalog items to customer + bulk, decimal qty allowed on `kg`/`meter`, integer on `piece`; `workshop_manager` blocked `403`; the tool row (`Trục in` / `Khuôn in`) and the money rows follow [money.md §3.1](business/money.md) | [flow.md §2](../docs/business/flow.md) | shipped | tests/e2e/sales.spec.ts |
| S2 | Confirm & Gate 1 (`Chờ cọc → Đã chốt`) | Transition `draft → sale` only after commercial checks AND Gate 1 (`prepaid` deposit or `postpaid`) | Passes active customer, priced lines, `Thương hiệu` (bulk), design file (`no_print` exempt; `reprint` auto-resolves or accepts attach), AND the `prepaid` Gate 1 deposit in [money.md §3.2](business/money.md); opens `order_receivable` for `prepaid`, `postpaid`, and `credit` | [flow.md §2.2](../docs/business/flow.md), [money.md §3](../docs/business/money.md) | shipped | tests/e2e/sales.spec.ts |
| S4 | Intentional edit history | Only human edits are logged | A human edit with a reason stores the actor, the field, the value before and the value after; an automatic change writes no change_log row | [glossary.md §15](business/glossary.md) | shipped | tests/e2e/sales-edit-history.spec.ts |
| S9 | Automatic production settlement | The commercial basis switches from ordered to actual produced output automatically | As soon as a line reports terminal good output, `amount_to_collect` follows the produced quantity, with `ordered_qty` only while produced is zero; a short run bills short and an overrun bills the overrun, with no manual button | [flow.md §2.4](../docs/business/flow.md), [money.md §3](../docs/business/money.md) | shipped | tests/e2e/production-board.spec.ts |

## Purchase

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| P1 | Order purchase | Buy what this order needs | Multi-line `origin=order` `PO` links to one confirmed `sales_order` (from `/purchase` queue or `/sales` shortcut), carries fixed 8% VAT and `unit`, scopes `printed_film` by `(material_id, product_id)` with product-specific display name and isolated stock, or links `product_id` (`pouch`) with BOM suggestion editable for supplier MOQ | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P2 | Stock purchase | Replenish shared stock | Multi-line `origin=stock` `PO` carries no sales order (`material_id` or `product_id`), fixed 8% VAT, and a server-derived `unit`: film, accessory and packaging lines book to `van_phat`, resin and additive lines to `blowing_machine`, and a mixed stock `PO` is refused | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P3 | Material need & PO edit | Show the BOM need on creation and allow pre-receipt updates | Suggested quantities pre-filled from BOM (+2% on `printed_film`); accountant edits lines directly at create or updates unreceived `PO` qty/price only with a mandatory reason | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P4 | Goods receipt | Received quantity enters stock and settles payable | Desktop `accountant`/`director` posts `receipt_done` in 1 step (or approves phone `receipt_draft`) with unit price locked to `PO`; records actual received qty (including roll variances) and allows `Chốt nhận đủ` on minor shortfalls (cancelling the unreceived remainder completely so payable settles strictly on actual received qty) | [supply.md §1.2](business/supply.md), [money.md §5](business/money.md) | shipped | tests/e2e/purchase.spec.ts |
| P5 | Supplier return | Wrong material goes back, payable shrinks | Warehouse drafts or Accountant posts via dedicated 540px `Phiếu trả hàng` drawer on Desktop with `Lý do trả` and mandatory R2 proof photo (`<= 5 MiB`); `receipt_done` reduces stock and parent `PO` payable | [supply.md §1.2](business/supply.md), [money.md §5](business/money.md) | shipped | tests/e2e/purchase.spec.ts |
| P6 | Computed PO status | Status follows receipts or manual short close | 1 of 2 received shows `partial_receipt`; `Chốt nhận đủ` cancels the unreceived remainder and closes to `received`; `PO` cancel blocked while `receipt_done` `PN` or posted `PC` allocations exist | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| P7 | Stored purchase money | The drawer shows what the order holds, never a recomputation | The `PO` view drawer renders `subtotal`, `vat` and `amount` exactly as the purchase record holds them, so an order whose VAT is not 8% of its total still shows its own three amounts and no view re-derives one from another | [supply.md §1.1](business/supply.md) | shipped | tests/e2e/purchase-drawer-money.spec.ts |

## Print

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| R1 | Create print job | One dispatch to Thanh Tùng across mixed orders | Accountant or Director creates `IN` on `/purchase` combining `tui_ngcs` (`piece`) and `single_film_pouch` (`kg`) orders, auto-filling `product.silk_print_price` from `/catalog` (`Nhỏ` 800, `Vừa` 900, `Lớn` 1.000 `đ/túi`) or manual per-kg price for `single_film_pouch` | [supply.md §3](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R2 | Dispatch slip | The shop needs one A5 paper | Printable A5 slip (`In`) lists every order, unit (`túi` / `kg`), and quantity | [supply.md §3](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R3 | Return | Goods come back in one or several deliveries | Accountant or Director records `returned_qty` and `damaged_qty` (`<= sent_qty`) per order line (entering manual `single_film_pouch` per-kg price before settlement if deferred) | [supply.md §3.1](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R4 | Write-off | Damaged print goods reduce stock with no payable | `damaged_qty > 0` posts `print_writeoff` row; stock drops; zero payable penalty on damaged qty | [supply.md §3.2](business/supply.md) | shipped | tests/e2e/purchase.spec.ts |
| R5 | Outstanding view | See all silk-screen orders in one newest-first list | `/purchase` `Gia công in lụa` tab lists all silk-screen orders newest-first with status, quantity, unit price, line total, and multi-select checkboxes (no sub-filter split) | [supply.md §3.1](business/supply.md), [module-spec.md §3](tech/module-spec.md) | shipped | tests/e2e/purchase.spec.ts |
| R6 | Print payable | The shop is paid from its open payables, ex-VAT, with no monthly statement | Payable opens ex-VAT (0%) on good `returned_qty` when return posts | [supply.md §3.2](business/supply.md), [money.md §5](business/money.md) | shipped | tests/e2e/purchase.spec.ts |

## Production

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| M1 | Sales work order | One line, run size chosen by QLSX | A confirmed sales line opens one work order (`SX-YYMM-NNN`) with its product, route, and print type; several work orders on the same line is normal; the step plan freezes at creation | [flow.md §3](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M2 | Stock work order | Rebuild inventory without a customer order | `origin=stock` names a stocked `Túi NGCS` product, carries no sales order, and its terminal `cut` posts `production_in` back into stock | [flow.md §3.1](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M3 | Issue on approve | No negative stock | `Duyệt / Xuất vật tư` moves `draft` to `ready` and posts every BOM issue at once with no reservation; insufficient stock refuses the whole approve and the order stays `draft` | [flow.md §3.2](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M7 | Accessory steps | Spout, handle, tag enforce Gate 2 (`order_receivable = 0`) | Order spout → handle → tag; `tui_ngcs` requires spout; an accessory report on a `prepaid` or `postpaid` order with a receivable under the delivered-quantity bill is refused `400 gate2_receivable_unpaid`, while `credit` orders, stock runs, `cut`, and `laminate` are never blocked | [flow.md §2.4](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M9 | Rework | A finished step is never reopened | `Lên bù` on a done order opens a new `SX` on the same sales line with a required reason and its own BOM issue; the prior cut step is corrected down with `correct_step_report`, so summed `produced_qty` and finished stock never double-bill | [flow.md §3.2](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M11 | Supplementary issue | A shortage never stops the run | While `ready` or `in_progress`, `Xuất bổ sung` posts one more `issue` row in the material's own unit and refuses it when stock cannot cover it | [flow.md §3.2](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M12 | Close and unused return | Nothing stays out of the warehouse | `Đóng lệnh` runs once every step reported, posts one `issue_return` for the unused quantity of each material, and moves the order to `done` | [flow.md §3.2](business/flow.md) | shipped | tests/e2e/production-board.spec.ts |
| M13 | Production stage board | The floor sees work per stage, not per work order state | Board shows `Ghép màng`, `Cắt túi`, and `Phụ kiện` columns and no `Máy thổi` column; one card per stage with work, the same order code on every card of an order, an order in two columns at once, drafts hidden, and no start action or done column; one running output total per card fed by the accountant's day-end number with no per-day history; a card with no output in the waiting row and a card with output in the doing row; an explicit completion tick closes a stage and records one scrap weigh; `Phụ kiện` is one merged step targeted at the cut quantity, refuses an accessory total above cut, and holds a `prepaid` or `postpaid` order with a receivable under `Chờ tất toán` until zero while `credit` passes; the priority tag covers every card and pause drops every card to its waiting row under `Tạm dừng`; `accountant` may open and report but not create, approve, or close | [decisions.tsv](decisions.tsv) | shipped | tests/e2e/production-board.spec.ts |

## Inventory

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| I1 | Stock ledger | One append-only truth per item and warehouse | Every movement is one signed row keyed by item × warehouse (`van_phat` or `blowing_machine`, independent, no transfer move); balance is derived; a zero balance stays visible and sorts below the stocked rows; `min_stock` is a nullable threshold per item × warehouse | [supply.md §2](business/supply.md) | shipped | tests/e2e/inventory.spec.ts |
| I3 | Manual adjustment | Counts drift, corrections stay visible | A count is optional and never scheduled: `accountant` or `director` enters the observed quantity on `/inventory` and `POST /api/inventory/adjust` (`record_stock_adjustment`) stores one `stock_adjustment` row plus exactly one signed `adjustment` ledger row carrying ledger balance, counted balance, signed difference, and a `KK-YYMM-NNN` code, moving no price; a zero difference is refused; a printed-film pair is countable like any other item | [supply.md §2](business/supply.md) | shipped | tests/e2e/inventory.spec.ts |

## Money

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Y10 | Tài chính & Máy thổi screens | Two hubs to read cash ledger, receivables, payables, accounts, and blowing machine | `/money` opens on `Sổ quỹ` with 4 single-label KPI cards (`Sổ quỹ`, `Phải thu`, `Còn phải trả`, `Tài khoản`) and single `Lập phiếu` CTA; `Phải thu` has expandable rows and invoice toggle; standalone `/blowing` hub tracks blowing machine revenue, costs, monthly result, and fund; `sales` and `warehouse` get refusal on both; `?status=draft` opens `Sổ quỹ` with `Nháp` pressed | [money.md §1](business/money.md), [module-spec.md §3](tech/module-spec.md) | shipped | tests/e2e/money.spec.ts |

## Access

| ID | Feature | Goal | Done when | Doc | Status | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| A1 | Sign in | Phone number, lockout, audit | Lockout after failures; every attempt audited; Director unlocks | [roles.md §3](business/roles.md) | shipped | tests/e2e/first-sign-in.spec.ts, tests/e2e/sign-in-lockout.spec.ts |
| A3 | Screen access | A role opens only its screens | Every mounted screen opens only for the roles in [roles.md §3](business/roles.md); `Sản xuất` (`/production`) is mounted for `director`, `workshop_manager` and `accountant` and refuses the other two roles | [roles.md §3](business/roles.md) | shipped | tests/e2e/catalog-screen-access.spec.ts, tests/e2e/production-board.spec.ts |

## Build order

Target shape: eight Desktop hubs (`catalog` `Danh mục`, `quotations` `Xin giá`, `sales` `Đơn hàng`, `purchase` `Mua hàng`, `inventory` `Kho`, `production` `Sản xuất`, `money` `Tài chính`, `blowing` `Máy thổi`). Catalog, quotations, sales, purchase, inventory, production, money, and blowing are mounted:


1. `platform` + `access`: sign-in, shared UI kit, shell, and role gates
2. `catalog`: master data, including customer ownership (`customer_id`) & `sales` own `Đối tác` scoping
3. `quotations` + `sales`: `Xin giá` (`BG`, pricing + MOQ + conversion) then `Đơn hàng` (`DH` root hub, `Chờ cọc` then Gate 1 then `Chốt đơn`, `Tuyến` routing)
4. `money` + `blowing`: `PT`/`PC` (`Payment Entry`), order settlement, `Hoàn khách`, `Tài khoản`, `Máy thổi` 50/50
5. `purchase`: `Mua hàng` (`/purchase`: `PO`, `PN`, dedicated `Phiếu trả hàng` drawer with R2 photo, `IN` silk subcontracting using `product.silk_print_price`, and `Còn phải trả` wiring)
6. `inventory`: `Kho` (`/inventory`: stock balances, stock card, direct count; `PX` deliveries and scrap sale stay open, tracked in [BACKLOG.md](BACKLOG.md))
7. `production`: workshop Kanban/SX (`Lệnh sản xuất`), auto-settlement
8. `/` landing: role-scoped landing strip
