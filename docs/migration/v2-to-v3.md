# v2 to v3 migration map

Transition context, kept out of `docs/business/` so the business docs contain only current truth.
Read this file only when reading v2 data or v2 code.

## Tables

| v2 | v3 |
| :--- | :--- |
| `cash_transactions` | `cash_voucher` |
| `customer_wallets` | wallet fields on `customer` + `wallet_allocation` |
| `production_orders` | `work_order` |
| `production_steps` | `job_card` |
| `production_step_reports` | `job_card` report fields |
| `stock_movements` | `stock_ledger_entry` |
| `stock_items.in_qty / out_qty / on_hand_qty / reserved_qty` | derived `stock_balance`, no column |
| `order_history` | dropped, one `change_log` |
| `employee_roles` | dropped, at most one role per employee; a floor helper has none |
| `sign_in_audits` / `sign_in_lockouts` | unchanged |
| `attachments` | unchanged |
| `sequences` | unchanged |

## Columns renamed

| v2 column | v3 |
| :--- | :--- |
| `sales_orders.brand` | `sales_order.brand`, one brand per order |
| `sales_orders.order_goods / order_cylinder / order_vat` | derived `goods / tool / order_total` |
| `sales_orders.settle_goods / settle_vat / settle_total` | derived `settlement_goods / settlement_total` |
| `cylinders`, `order_cylinders` | `print_tool`, plus one tool line per order |
| `cylinders.paid` | dropped; the allocation on the order is the only paid record |
| `cylinders.code` | Legacy v1 row code (`TRUC-#####`), not carried into `print_tool.code` |
| `cylinders.ma_truc` | `print_tool.code`, uppercased and carried unchanged; a blank, duplicate, non-alphanumeric, or over-32-character code stops that row |
| `cylinders.mau_in` | `print_tool.product`, the product name the set prints |
| `cylinders.vi_tri` | `print_tool.location`, mapped to the five location codes |
| `cylinders.customer_id` | `print_tool.customer` when the row has one; the v1 rows carry none, so it stays blank until the operator fills it |
| `stock_items.group` values `tui_ngcs / nvl / phu_kien / phe_lieu` | `stock_pouch / material / accessory / scrap` |
| `products.pouchStyle` | `product.pouch_style` + `seal_type` + `closure` + `features` |
| `products.unit` values `tui / m / kg / cai / cuon` | `piece / meter / kg / piece / meter`; there is no roll unit, so a `cuon` row needs its length in metres |
| `products.name` carrying the colour and size, such as `NGCS Đỏ Lớn` | `colour` + `size_class` fields |

The `CTI` master series is retired: a carried cylinder keeps its engraving code and no number is reserved.

v2 kept the NGCS colour and size inside the product name. v3 stores both as fields, because each pair is a
product with its own stock. The catalogue is the baobivanphat catalogue: colours Đỏ, Đen, Vàng, Hồng, Tím,
sizes Lớn, Trung, Nhỏ, and one product per pair that exists. A pair nobody sells has no product and no stock
row.

## Codes renamed

| v2 | v3 |
| :--- | :--- |
| `standup_doypack` | `stand_up_pouch` |
| `four_side_seal` | `quad_seal` |
| `t_shirt` | `t_shirt_bag` |
| `die_cut` | `die_cut_handle` |
| `center_seal` | `pillow_bag` |
| `flat_bottom_box_pouch` | `flat_bottom_pouch` |
| `fold_over_top` | feature `fold_over_header` |
| `side_gusset_center_seal` | deleted, duplicate of `side_gusset` |
| `side_gusset_standup` | deleted, cannot exist |
| `mo_draft / confirmed / progress` | `draft / ready / in_progress` |
| `cash_voucher` kind `receipt` / `payment` | `receive` / `pay` |

## Screens

| v2 folder | v3 module |
| :--- | :--- |
| `pages/orders` | `sales` |
| `pages/purchase` | `purchase` + `print` |
| `pages/production` | `production` |
| `pages/inventory` | `inventory` |
| `pages/finance` | `money` |
| `pages/catalog` | `catalog` |
| `pages/quotations`, `pages/print` | never built in v2, no mapping |

## Do not carry

- v2 decisions archive: history, never input.
- The two `entire-*` decision rows: superseded by `github-only-source-of-truth-2026-10-29`.
- `odoo-delivery-backorder-discipline`: superseded by `no-backorder-settlement-lock-2026-10-31`.
- The v2 sentence that wallet money is allocated to the oldest order only.
- Any v2 sentence that calls the statutory ledger part of the app.
