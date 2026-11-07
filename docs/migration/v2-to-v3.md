# v2 to v3 migration map

Transition context, kept out of `docs/business/` so the business docs contain only current truth.
Read this file only when reading v2 data or v2 code.

## Tables

| v2 | v3 |
| :--- | :--- |
| `cash_transactions` | `cash_voucher` + `cash_voucher_line` (`Payment Entry` + `Payment Entry Reference`) |
| `customer_wallets` | retired; customer advances stay as unallocated `PT` vouchers |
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
| `products.print_type`, empty in every v1 row | `product.print_type` by group: `laminated_pouch` and `laminated_roll` are `rotogravure`; `single_film_pouch` and `tui_ngcs` are `silk_screen` |
| `products.pouch_style` value `roll_stock` | no style, because a roll carries none; the other values follow the codes table above |
| `products.closure_type` values `spout_16mm_45deg` and `spout_10mm_center` | `product.closure` `spout`, dropping the size suffix; `products.has_spout` is the same fact as a flag and either signal sets it |
| `products.has_handle` / `has_tag` | `handle_type` `fit_handle` / feature `tag`; every v1 row holds zero for both |
| `products.thickness_mic` | `product.thickness_mic`, micrometres; the other dimensions stay millimetres |
| `products.length_mm`, `width_mm`, `bottom_gusset_mm`, `side_gusset_mm` holding `0` | no value, because v1 wrote `0` where there is no gusset |
| `products.standard_price_vnd` at zero or empty | no `selling_price` |

## Carried products

A carried product keeps its `SP-#####` code, and the `SP` series is reserved up to the highest code the export
holds, so the next create takes the code after it. It lands with whatever spec fields the old row holds;
[supply.md §2](../business/supply.md#2-product-spec-and-bom) owns the incomplete-spec exception.

A row whose code already exists in the target is left exactly as it is, and a second run inserts nothing. The
import never rewrites a stored employee or a stored master, because the stored row may already carry a real
password, a role change, or a location the operator set by hand.

Fourteen `tui_ngcs` rows carry the colour and size inside their name, and the import never reads a name. The
thirteen rows in this table take the pair below; the other one would be a second product for a pair that
already exists.

| v1 row | Name | `colour` | `size_class` |
| :--- | :--- | :--- | :--- |
| SP-00001 | NGCS Đỏ Lớn | `red` | `large` |
| SP-00002 | NGCS Đen Lớn | `black` | `large` |
| SP-00003 | NGCS Vàng Lớn | `yellow` | `large` |
| SP-00004 | NGCS Hồng Lớn | `pink` | `large` |
| SP-00005 | NGCS Xanh Dương Lớn | `blue` | `large` |
| SP-00006 | NGCS Tím Lớn | `purple` | `large` |
| SP-00008 | NGCS Hồng Trung | `pink` | `medium` |
| SP-00009 | NGCS Tím Trung | `purple` | `medium` |
| SP-00010 | NGCS Đen Nhỏ | `black` | `small` |
| SP-00011 | NGCS XD Nhỏ | `blue` | `small` |
| SP-00012 | NGCS Vàng Nhỏ | `yellow` | `small` |
| SP-00013 | NGCS Trắng Nhỏ | `white` | `small` |
| SP-00014 | NGCS Không In Lớn | `silver` | `large` |

| Stopped row | Name | Reason |
| :--- | :--- | :--- |
| SP-00007 | NGCS XD Hoa Hồng Lớn | the same size and colour as SP-00005, and one product exists per pair |
| SP-00022 | HD Xếp Hông 30x20x30 | the operator dropped the row rather than add its style to the group |

`SP-00022` HD Xếp Hông is a `single_film_pouch` carrying `side_gusset`, and
[pouch-matrix.md §6](../business/pouch-matrix.md#6-matrix-group-by-style) gives that group only `t_shirt_bag`
and `die_cut_handle`. The operator dropped it on 2026-11-06 instead of widening the matrix
(`v3-import-drops-one-product-2026-11-06`).

`NCC-00013` MỘC ẤN, carried in the converted export as `DT-00334`, and `NCC-00015` ĐÔNG VÂN MIỀN NAM,
`DT-00336`, are carried `inactive` so the app holds every party the export held. Neither joins the active
list, so the shop still keeps one silk shop and one cylinder supplier
(`v3-one-list-v3-2026-11-06`).

## Carried cylinders

Every cylinder keeps its engraving code and carries the product name and the last location. The v1 rows carry
no customer link, so a carried set opens blank and the operator fills it later
([catalog.md §5](../business/catalog.md#5-print-tool-master)). The location maps as below, and a value outside
this table stops that row.

| v1 `vi_tri` | `print_tool.location` |
| :--- | :--- |
| `VẠN PHÁT` | `vanphat` |
| `TRANG TÍN` | `trang_tin` |
| `KIẾN TÂM` | `kien_tam` |
| `TUỆ NHI` | `tue_nhi` |


The `CTI` master series is retired: a carried cylinder keeps its engraving code and no number is reserved.

v2 kept the NGCS colour and size inside the product name. v3 stores both as fields, because each pair is a
product with its own stock. The catalogue is the baobivanphat catalogue: colours Đỏ, Đen, Vàng, Hồng, Tím,
Xanh Dương, Trắng, Bạc, sizes Lớn, Trung, Nhỏ, and one product per pair that exists. A pair nobody sells has
no product and no stock row. A bag whose name says không in is a plain bag that keeps the base colour of its
film, because no NGCS bag is printed by cylinder; it still goes to silk with the customer's brand when an
order asks for it.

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
