# v3 glossary

One concept, one English code, one Vietnamese label. Backend and agent text use the code. The UI shows the label.

A row is the only place a name is decided. Renaming anything here needs a new row in `docs/decisions.tsv`.

Read this file before naming anything. Do not invent a second label for a concept that already has a row.

`Status` means:

| Status | Meaning |
| :--- | :--- |
| `settled` | decided and usable |
| `pending` | needs an operator decision before code uses it |

## 1. Core entities

| Code | Label | Meaning | Status |
| :--- | :--- | :--- | :--- |
| `sales_order` | Đơn hàng | The root document. One `DH` code from creation. Holds the commercial terms and owns every child document. Carries `amended_from` when it replaces a cancelled order. | settled |
| `sales_order_line` | Dòng hàng | One product on one order. Carries the spec snapshot and the quantity ledger. | settled |
| `purchase_order` | Đơn mua hàng | Material bought from one supplier. Origin is `order` or `stock`. | settled |
| `receipt` | Phiếu nhận hàng | Goods arriving from a supplier. **Never money.** Money direction is `cash_voucher` with kind `receive`. | settled |
| `delivery` | Phiếu giao hàng | Goods leaving to the customer. Needs a proof photo. | settled |
| `work_order` | Lệnh sản xuất | Work performed at the workshop. Origin is `sales` or `stock`. See §4. | settled |
| `job_card` | Bước làm | One work step on one work order. The unit a technician claims and reports on. | settled |
| `print_job` | Phiếu gửi in | Silk-screen dispatch to one silk shop. Covers many orders. Not a purchase order. | settled |
| `cash_voucher` | Phiếu thu / Phiếu chi | Money in or out (ERPNext `Payment Entry` shape). `kind` is `receive` or `pay`. Links directly to a `sales_order` or supplier document (`purchase_order` / `receipt` / `print_job`). | settled |
| `stock_ledger_entry` | — | One signed stock movement. The only source of truth for quantity. | settled |
| `stock_balance` | Tồn kho | Cached balance derived from the ledger. Never written by hand. | settled |
| `partner` | Đối tác | One party. Holds the `customer` role, the `supplier` role, or both, and carries one `DT` code. | settled |
| `customer` | Khách hàng | The customer role of a partner. The buyer of an order. Holds its own payment mode and salesperson. | settled |
| `supplier` | Nhà cung cấp | The supplier role of a partner. Buyer of nothing; sells material or silk work. Holds its own kind and payment mode. The cylinder maker is not a v3 supplier. | settled |
| `product` | Sản phẩm | Something sold to a customer. Owns spec and BOM. | settled |
| `product_spec` | Quy cách sản phẩm | The product's physical spec: group, style, seal, closure, features, dimensions, print type, accessories, cut pitch, both widths. The order line copies it at creation. | settled |
| `bom` | Định mức vật tư | Material consumption per unit of one product, one layer per row. Lists layers; reserves no stock. | settled |
| `product_component` | Dòng định mức | One material row on the product's current BOM. Links a `material` row and stores the quantity per unit. The unit comes from the product group and is not stored on the row. | settled |
| `material` | Vật tư | Something bought and consumed. Film, accessories, packaging. | settled |
| `print_tool` | Trục in | The customer's rotogravure cylinder, bought outside the app. Keeps its last location only. An offset plate is not a row here. | settled |
| `employee` | Nhân viên | One person, at most one role. A floor helper has none. | settled |

## 2. Document states

States are prefixed by document where the same word would otherwise mean two things.

### 2.1 Sales order

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Quotation. Same record, a line selects a catalog product and may have no unit price yet. |
| `sale` | Đã chốt | Customer agreed. Receivable opens. |
| `full` | Đã giao đủ | **Computed, never stored.** Delivered quantity reached the settled quantity (`produced > 0 ? produced : ordered`). Money may still be owed. |
| `completed` | Hoàn thành | **Computed, never stored.** The order is `full` **and** nothing is left to collect. Only this closes it |
| `cancel` | Đã hủy | Terminal. |

Rejection is not a state and not a note. A rejected draft stays `draft` or is cancelled manually.

### 2.2 Other documents

| Document | Code | Label |
| :--- | :--- | :--- |
| purchase_order | `ordered` | Đã đặt |
| purchase_order | `partial_receipt` | Nhận một phần |
| purchase_order | `received` | Đã nhận đủ |
| purchase_order | `cancel` | Đã hủy |
| receipt | `receipt_draft` | Nháp phiếu nhận |
| receipt | `receipt_done` | Đã nhập |
| receipt | `cancel` | Đã hủy |
| delivery | `delivery_draft` | Nháp phiếu giao |
| delivery | `delivery_done` | Đã giao |
| delivery | `cancel` | Đã hủy |
| print_job | `job_draft` | Nháp phiếu in |
| print_job | `sent` | Đã gửi |
| print_job | `partial` | Nhận một phần |
| print_job | `closed` | Đã đóng |
| print_job | `cancel` | Đã hủy |
| work_order | `draft` | Nháp lệnh |
| work_order | `ready` | Sẵn sàng |
| work_order | `in_progress` | Đang làm |
| work_order | `done` | Xong |
| work_order | `cancel` | Đã hủy |
| cash_voucher | `draft` | Nháp |
| cash_voucher | `posted` | Đã ghi sổ |
| cash_voucher | `cancel` | Đã hủy |
| job_card | `open` | Chờ nhận |
| job_card | `claimed` | Đã nhận |
| job_card | `paused` | Tạm dừng |
| job_card | `running` | Đang làm |
| job_card | `finished` | Xong |
| job_card | `cancel` | Đã hủy |
| job_card | `priority` | — |

`full`, `done`, `closed`, `received`, and `completed` are five different words and are never interchangeable.
`full` means the goods went out. `completed` means the goods went out and the money came in.

`priority` is a flag on a job card, not a state. It puts the card at the front of its step queue; only the
workshop manager and the Director may set it ([flow.md §4.4](flow.md)).

Work-order states follow decision `v3-no-reservation-issue-at-submit-2026-11-01` and replace v2's `mo_draft / confirmed / progress`.

A supplier return is not a separate document: it is a `receipt` with `is_return` and `return_against`, so it
uses the receipt states ([supply.md §5.5](supply.md)).

## 22. Accounting unit

Rules live in [money.md §6](money.md). The rows below carry the operator approved labels.

| Code | Label | Meaning | Status |
| :--- | :--- | :--- | :--- |
| `unit` | Đơn vị | The accounting unit dimension (ERPNext Accounting Dimension). Every `stock_ledger_entry`, every `cash_voucher`, and every document carries exactly one. Two values: `van_phat` and `blowing_machine`. | settled |
| `van_phat` | Vạn Phát | Vạn Phát as a unit value: the host. Holds the bank/cash accounts and shares monthly `Máy thổi` P&L 50/50 (taking the odd `1đ` remainder). | settled |
| `blowing_machine` | Máy thổi | Independent operating unit sharing Vạn Phát bank/cash accounts; owns its own operating revenue, costs, and `Quỹ Máy thổi`, splitting monthly operating P&L 50/50 with `Vạn Phát` / `Tuệ Nhi`. | settled |
| `unit_result` | Kết quả tháng | Monthly operating result (`posted` `PT` minus `PC` excluding settlement transfers) settled 50/50 between `Vạn Phát` and `Tuệ Nhi`, locking the settled month permanently. | settled |
| `blowing_fund` | Quỹ Máy thổi | Cumulative net cash across all `posted` `blowing_machine` `PT`/`PC` vouchers including 50/50 settlements. | settled |

### 2.3 Document label rule

Every document label is `Đơn | Phiếu | Lệnh` plus its object. Never a bare object, never two labels for one document.

| Code | Label | Never call it |
| :--- | :--- | :--- |
| `sales_order` | Đơn hàng | Phiếu bán, Hồ sơ bán |
| `purchase_order` | Đơn mua hàng | Phiếu mua |
| `receipt` | Phiếu nhận hàng | Phiếu nhập, Phiếu nhận |
| `delivery` | Phiếu giao hàng | Phiếu xuất, Phiếu giao |
| `cash_voucher` kind `receive` | Phiếu thu | Phiếu thu tiền mặt |
| `cash_voucher` kind `pay` | Phiếu chi | Phiếu chi tiền mặt |
| `print_job` | Phiếu gửi in | Lô gửi in, Phiếu in |
| `work_order` | Lệnh sản xuất | Phiếu sản xuất, Lệnh SX |
| `job_card` | Bước làm | Công đoạn |
| `receipt` with `is_return` | Phiếu trả hàng | Phiếu trả NCC |
| `delivery` with `is_return` | Phiếu thu hồi hàng | Phiếu trả hàng, Phiếu nhập lại |

A cash voucher is one document with a `kind`. There is no separate "phiếu thu tiền mặt" and "phiếu thu chuyển khoản"; the account is a note on the voucher.

### 2.4 Return reasons

A return carries one reason and one photo, whichever side it comes from
([supply.md §5.5](supply.md), [flow.md §6](flow.md)).

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `wrong_spec` | Sai quy cách | The goods do not match the agreed spec. |
| `damaged` | Hư hỏng | The goods arrived damaged. |
| `print_error` | Lỗi in | A print defect on the goods. |

## 3. Product groups, units, routes

| Code | Label | Unit | Workshop |
| :--- | :--- | :--- | :--- |
| `laminated_pouch` | Túi màng ghép | `piece` | Depends on route |
| `laminated_roll` | Cuộn màng ghép | `meter` | Laminate, splitting inside it |
| `single_film_pouch` | Túi màng đơn | `kg` | None |
| `tui_ngcs` | Túi NGCS | `piece` | Accessory only, or manufacture when out of stock (§4) |

`tui_ngcs` is a stocked bulk product: a laundry-detergent pouch kept in stock. It comes in three sizes and several colours, and each size and colour pair is its own product with its own stock. Customer order flow: issue from stock, send to silk print, receive, fit spout, fit handle if the spec has one, deliver. It has no order-driven purchase order; the print job is its lock. Stock normally covers the order, so the customer waits only for the silk and the accessories. When stock runs out the order is still taken and paid, the warehouse reports the shortage, the accountant buys material, and QLSX issues a **stock** work order whose output returns to stock; the delivery waits for that run.

The difference from a custom pouch, in one line: `tui_ngcs` is printed with the **company's** design and kept in stock; a custom `laminated_pouch` is printed with the **customer's** design, carries that brand inside its product name, and is never stocked. That is why an order for `tui_ngcs` needs a brand field to tell customers apart, and an order for a custom pouch does not.

| Unit code | Label | Used for |
| :--- | :--- | :--- |
| `piece` | túi / cái | bags and counted pieces |
| `meter` | m | film and rolls, always metres |
| `kg` | kg | `single_film_pouch` only |

`cái` is banned as a code. It survives only as a label word. No product group uses a roll unit.

| Route code | Label | Meaning |
| :--- | :--- | :--- |
| `in_house` | Tự sản xuất | Buy printed film for this order, take plain film from stock, run laminate then cut. |
| `combine` | Kết hợp | Buy semi-finished printed pouches, accessory steps only. |
| `trading` | Thương mại | Buy finished pouches. Only a tag puts it through the workshop. |

### Run widths

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `web_width_mm` | Khổ nguyên liệu | Width of the film the machine takes in; the parent roll. |
| `finished_width_mm` | Khổ thành phẩm | Width the customer receives, fixed by the product spec. |
| `lanes` | Số làn | Derived, never typed: `Math.floor(web_width_mm / finished_width_mm) >= 1`. |

`Khổ nguyên liệu` and `Khổ thành phẩm` are printed as adjacent rows on Vietnamese slitting-machine
specifications, and converters use "chia khổ thành phẩm" for the slitting output. The roll pair is **cuộn
mẹ** and **cuộn con**. The app uses **Số làn** because the same field also counts bag lanes across a web.

Stocked colours, for `tui_ngcs` only, from the v2 to v3 migration map
([supply.md §2](supply.md)):

| Code | Label |
| :--- | :--- |
| `red` | Đỏ |
| `black` | Đen |
| `yellow` | Vàng |
| `pink` | Hồng |
| `purple` | Tím |
| `blue` | Xanh Dương |
| `white` | Trắng |
| `silver` | Bạc |

Only `laminated_pouch` has a selectable `Tuyến` (`route`, defaulting `null` at `Chốt đơn`). QLSX (`workshop_manager`) or `director` selects/switches it after `Gate 1` and before any `PO` or `SX` starts, at which point it locks. Every other group has a fixed branch: `laminated_roll` buys printed film, `single_film_pouch` buys plain pouches against the order, `tui_ngcs` issues stock from Vạn Phát and buys nothing per order.

## 4. Work order origins

| Origin | Label | Belongs to | Input | Output | Trigger |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `sales` | Lệnh cho đơn | One `sales_order_line` | Material issued for that order | Delivered to the customer | QLSX creates it when material is in stock |
| `stock` | Lệnh bổ sung tồn | Warehouse report, no sales order | Material bought by a `stock` purchase order | Returns to `stock_balance` | Stock hits its floor; warehouse reports; accountant buys; QLSX creates the order |

`stock` origin exists because `tui_ngcs` is manufactured for inventory, not for one customer. The same origin covers any product the company decides to build ahead of demand.

A `sales`-origin work order carries accessory steps once Gate 2 (`order_receivable = 0` for `prepaid`, or `postpaid`) is satisfied. A `stock`-origin order never does; accessories belong to the customer's order.

QLSX decides the quantity of a `stock` work order. v3 has no automatic reorder point and no suggested quantity: the warehouse reports a shortage, and QLSX sets the run size.

A `stock` work order builds the `tui_ngcs` product itself and puts it in stock. There is no separate half-finished SKU: the bag before the silk print is the same product, held in stock before printing.

A work order does **not** reserve material. Submitting it issues what it needs and stock drops at once. If stock cannot cover the issue, the submit is refused and the work order stays `draft`. There is no `waiting_materials` state.

## 5. Pouch styles

The pouch is five fields, not one. Full matrix and compatibility rules: `docs/business/catalog.md`.

| Code | Label | Status |
| :--- | :--- | :--- |
| `stand_up_pouch` | Túi đáy đứng | settled |
| `three_side_seal` | Túi 3 biên | settled |
| `side_gusset` | Túi xếp hông | settled |
| `flat_bottom_pouch` | Túi 8 cạnh | settled |
| `quad_seal` | Túi 4 biên | settled |
| `pillow_bag` | Túi lưng giữa | settled |
| `t_shirt_bag` | Túi quai thỏ | settled |
| `die_cut_handle` | Túi hột xoài | settled |

`tui_ngcs` is fixed to `stand_up_pouch`. A pouch is five fields: style, seal, closure, features, and group — see `catalog.md`.

## 6. Seal, closure, features

Three dimensions, deliberately separate from the style.

| Dimension | Codes |
| :--- | :--- |
| `seal_type` | `back_center` (Hàn lưng giữa), `back_offset` (Hàn lưng lệch), `none` (Không hàn dọc) |
| `closure` | `open` (Miệng hở), `zipper` (Zipper bấm), `zipper_slider` (Zipper kéo), `adhesive_tape` (Dán keo), `spout` (Vòi) |
| `features` | `tear_notch` (Rãnh xé), `hang_hole` (Lỗ treo), `fold_over_header` (Ép đầu gập), `tag` (Tem) |

Spouts are inner diameter. `spout_16_corner` is a corner spout set at 45 degrees in the top edge, not a
45-degree cone, and its flange is 52 mm.

| Code | Label | Note |
| :--- | :--- | :--- |
| `spout_10_center` | Vòi 10 | 10 mm ID, centre |
| `spout_16_corner` | Vòi 16 góc | 16 mm ID, 18 mm OD, 52 mm flange, corner at 45 degrees |
| `spout_22` | Vòi 22 | 22 mm ID |

`tui_ngcs` requires a spout. A missing spout is a validation error, never a silent skip.

`fold_over_header` was a style in v2. It is a feature, like `tear_notch`, and applies to `single_film_pouch` only.

## 7. Print types and purchase line kinds

Vạn Phát owns no rotogravure or offset press.

| Code | Label | Where it happens |
| :--- | :--- | :--- |
| `no_print` | Không in | Plain goods. |
| `silk_screen` | In lụa | Cơ sở in Thanh Tùng, outside the factory; tracked by a `print_job`. Goods stay on hand. |
| `rotogravure` | In trục | Supplier prints; inside the purchase order. |
| `offset` | In offset | Supplier prints; inside the purchase order. |

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `cylinder` | Trục in | The physical tool for `rotogravure`. Stored as a `print_tool`. |
| `plate` | Khuôn in | The offset fee, charged once on the first order of a design. Not a `print_tool` and not a stored location. |

A rotogravure order uses a `cylinder`. An offset order carries a `plate` fee and no `print_tool`. The choice follows the print type and is never made by hand. `silk_screen` and `no_print` use neither.

| Purchase line kind | Label | Used by |
| :--- | :--- | :--- |
| `printed_film` | Màng in | `laminated_pouch` in_house, `laminated_roll`, a `tui_ngcs` stock run. Unique to one product. |
| `plain_film` | Màng trơn | Shared stock; `stock` origin only. |
| `pouch` | Túi | `combine`, `trading`, `single_film_pouch`. `order` origin only. |
| `accessory` | Phụ kiện | `stock` origin only. |

## 8. Order types

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `new_print` | In mới | New design, needs a full new tool set and a new design file. |
| `reprint` | Tái bản | Reprint with existing tools, reusing the latest design file of the product. |
| `reprint_edit` | Tái bản chỉnh sửa | Redo selected colours or tools, with a new design file. |

The type is required on every printed order and only those three exist. An order with `no_print` has no
type and needs no design file. A new cylinder may be recorded at any time, with no reason and no approval.

## 9. Work steps

| Code | Label | Unit of report | Consumes |
| :--- | :--- | :--- | :--- |
| `laminate` | Ghép màng | meter at the finished width | Printed film + plain film |
| `cut` | Cắt túi | piece | Laminated film at the finished width |
| `fit_spout` | Đóng vòi | piece | Cut bags |
| `fit_handle` | Dập quai | piece | Cut bags |
| `fit_tag` | Dán tem | piece | Cut bags |

A plastic handle is `fit_handle`. There is no separate `quai_nhua` code and no `gan_quai_nhua` step.

The last three are the accessory steps. The app groups them under one heading, **Phụ kiện**, while each keeps
its own code and its own SKU. `tui_ngcs` takes a spout always, a handle only when the spec has one, and never
a tag.

The technician enters good output; the system computes waste from the finished metres and the cut pitch
([supply.md §8.2](supply.md)). Scrap is weighed at the end of a run on that
machine, not inside the report.

## 10. Money

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `amount_to_collect` | Tổng cần thanh toán | `settlement_total` computed on `produced > 0 ? produced : ordered` for each line (`order_total` before production reports). |
| `order_paid` | Đã thu | Net money received on `PT` vouchers linked to this order (minus any `PC` customer refund linked to this order). |
| `order_receivable` | Còn phải thu | `amount_to_collect - order_paid`, never below zero. |
| `line_amount` | Thành tiền | Quantity times unit price on one line. |
| `goods_amount` | Tổng tiền | Sum of `Thành tiền` before VAT. Tool cost is included here. |
| `vat_amount` | VAT 8% | Document VAT. The rate is the fixed rate from `v3-vat-fixed-8-2026-11-02`, currently 8%. The label shows that rate. It is not an input on the order. |
| `order_total` | — | Booked goods (`ordered * unit_price`) plus tool, plus VAT. |
| `settlement_total` | — | Recomputed automatically from `produced > 0 ? produced : ordered` on each line. |
| `invoiced` | Đã xuất hóa đơn | A flag only. No number, no date, no file. |
| `missing_price` | Thiếu giá | Derived flag: a goods line has no unit price. Never a column. |

Collection labels, read from the three amounts and never stored:

| Label | Shown when |
| :--- | :--- |
| Chưa thu | nothing received on the order |
| Đã cọc | partially paid before delivery |
| Đã thu một phần | partially paid after delivery |
| Đã thu đủ | paid equals the amount to collect |
| Hoàn tiền | money was refunded |

`missing_price` (a goods line has no unit price) is a derived flag, never a column.

Cash kinds: `receive` (Phiếu thu), `pay` (Phiếu chi). Never `receipt` and never `payment` — those two words belong to goods and to nothing else in v3.

Voucher prefixes: `PT` for money in, `PC` for money out.

| Cash category | Label |
| :--- | :--- |
| `customer_receipt` | Thu khách |
| `supplier_payment` | Trả tiền NCC |
| `customer_refund` | Hoàn khách |
| `scrap_sale` | Bán phế liệu |
| `salary` | Lương |
| `operations` | Vận hành |
| `logistics` | Vận chuyển |
| `other` | Khác |

The account is a note on the voucher and never an amount.

| Account | Label |
| :--- | :--- |
| `sacom` | Sacombank |
| `acb` | ACB |
| `vietcom` | Vietcombank |
| `cash` | Tiền mặt |

## 11. Parties

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `prepaid` | Trả trước | Paid before the goods are received, either as a deposit or at the moment of receipt. A supplier role that pays at receipt is `prepaid`. A new customer role starts here. |
| `postpaid` | Trả sau | Goods received first, payment later. A `silk` supplier role is always `postpaid`. The Director moves a customer role here manually. |
| `material` | NCC vật tư | Sells film, accessories, packaging. |
| `silk` | Cơ sở in lụa | The only silk shop is cơ sở in Thanh Tùng. Receives goods for silk printing. Payment is always `postpaid`. |

Brand is a JSON list on the partner, not a table: `partner.brands_json`. That list is only a suggestion
when typing an order.

One order carries **one** brand. Different brands mean different orders, never two brands on one order.

- Stock goods sold in bulk (`tui_ngcs`, `single_film_pouch`): the brand is required, so orders for different customers can be told apart. Confirming such an order without a brand is refused.
- A product made for one customer only: the brand is already part of the product name, and the order
  field may stay empty.

## 12. Locations

Cylinder locations, last known only, no stock document. An offset plate has no location.

| Code | Label |
| :--- | :--- |
| `vanphat` | Kho Vạn Phát |
| `trang_tin` | Trang Tín |
| `kien_tam` | Kiến Tâm |
| `tue_nhi` | Tuệ Nhi |
| `at_customer` | Khách đang giữ |

## 13. Roles and screens

| Code | Label |
| :--- | :--- |
| `director` | Giám đốc |
| `workshop_manager` | Quản lý xưởng |
| `accountant` | Kế toán |
| `sales` | Kinh doanh |
| `warehouse` | Thủ kho |
| `technician` | Kỹ thuật |
| `worker` | Công nhân |

Rank, scope, device and the no-Admin rule are owned by [roles.md §1](roles.md).

| Screen code | Label |
| :--- | :--- |
| `me` | Công và lương |
| `catalog` | Danh mục |
| `sales` | Đơn hàng |
| `production` | Sản xuất |
| `inventory` | Kho & Mua hàng |
| `money` | Tài chính |
| `floor_inventory` | Kho điện thoại (`/floor/inventory`) |
| `floor_job` | Việc máy điện thoại (`/floor/job`) |

Which role opens which screen is owned by [roles.md §3](roles.md#3-screen-access--mobile-floor-constraints).

The v2 screen codes `orders` and `finance`, and separate `purchase` nav link (merged into `inventory`), are retired (`v3-order-centric-desktop-first-2026-11-10`).

## 14. Stock movement kinds

| Code | Label | Triggered by |
| :--- | :--- | :--- |
| `receipt` | Nhập hàng | Goods receipt posted |
| `issue` | Xuất kho | Material consumed by a work order |
| `issue_return` | Nhập lại | Unused material returned from a work order |
| `scrap_in` | Nhập phế liệu | Scrap weighed at the end of a run |
| `delivery` | Xuất giao | A delivery posted with goods leaving; a return posts no movement |
| `supplier_return` | Trả hàng NCC | Supplier return posted |
| `adjustment` | Điều chỉnh | Manual count correction |
| `print_writeoff` | Hủy khi in | Print job write-off |

Stock is tracked in a single workshop ledger (`stock_ledger_entry`), referencing either `material_id` or `product_id`. Waste creates no movement; scrap does: one `scrap_in` row in kilograms per run.

Stock groups:

| Stock group | Label |
| :--- | :--- |
| `stock_pouch` | Túi tồn |
| `material` | Nguyên vật liệu |
| `accessory` | Phụ kiện |
| `scrap` | Phế liệu |

Waste has no group, because waste never enters stock. v2 named the first one `tui_ngcs`; v3 names it by
what it holds.

## 15. Codes and Change Log

| Code | Label | Pattern | Reset |
| :--- | :--- | :--- | :--- |
| `master_code` | Mã danh mục | `PREFIX-NNNNN` | never |
| `document_code` | Mã chứng từ | `PREFIX-YYMM-NNN` | monthly (`00:00 Asia/Ho_Chi_Minh`) |

Master prefixes:

| Master prefix | Entity |
| :--- | :--- |
| `SP` | `product` |
| `DT` | `partner` |
| `NV` | `employee` |
| `NVL` | `material` |

Document prefixes:

| Document prefix | Document |
| :--- | :--- |
| `DH` | `sales_order` |
| `PO` | `purchase_order` |
| `PN` | `receipt` |
| `PX` | `delivery` |
| `SX` | `work_order` |
| `IN` | `print_job` |
| `PT` | `cash_voucher` kind `receive` |
| `PC` | `cash_voucher` kind `pay` |

Never parse a code to infer an attribute. Read the stored field.

### 15.1 Code allocation (`code_allocation`)

A code is issued by `allocateCode` in the `platform` module immediately before the write that stores the record (after all validations pass):

- `code_allocation` holds one append-only row per issued code (`series`, `value`, `request_id`). Within a series, values are sequential (`1, 2, 3...`, up to `999` per month for documents and `99,999` for masters).
- A stored row is never updated or deleted, so a cancelled document never returns its number.
- A repeated call with the same `request_id` returns the stored code without spending a new number; a failed validation before `allocateCode` spends nothing.

### 15.2 Change log (`change_log`)

`change_log` records intentional human edits: one append-only row per changed field (`entity`, `entity_id`, `field`, `before`, `after`, optional `reason`, `actor_id`, `time`). Automatic or derived changes write no row, and a save where `before === after` writes no row.

## 16. Banned

These words never appear in v3 code, docs, or UI:

| Banned | Use instead |
| :--- | :--- |
| `cho_coc`, `giao_hang`, `da_giao` as states | `draft`, `sale`, `delivery_done` |
| `cái` as a unit code | `piece` |
| `credit`, `immediate` as supplier payment terms | `prepaid`, `postpaid` |
| `KH`, `NCC` as master prefixes | `DT` |
| "Còn lại", "Số dư nợ", "Đã thanh toán", "Credit khả dụng" | "Còn phải thu" |
| `TD` voucher prefix | `PT` |
| `waiting_price`, `priced`, `editing` as sales states | none exist |
| `waiting_materials` as a work order state | no such state; the order stays `draft` |
| `payment` for money | `cash_voucher` with kind `receive` or `pay` |
| `orders`, `finance` as screen codes | `sales`, `money` |
| `quai_nhua`, `gan_quai_nhua` | `fit_handle` |
| `mang_nvl`, `tui_btp`, `tui_tp`, `tui_tron` | deleted in v2; keep deleted |
| `doypack` as a code | alias only |

## 17. ERPNext alignment

v3 borrows ERPNext names for documents and none of its framework. This table is the contract between the
two vocabularies: a term that does not map is either ours or a mistake.

| v3 | ERPNext | Difference |
| :--- | :--- | :--- |
| `sales_order` / `sales_order_line` | Sales Order / Sales Order Item | same role |
| `purchase_order` | Purchase Order | same role |
| `receipt` | Purchase Receipt | same role, goods only |
| `receipt` with `is_return` | Purchase Receipt with `is_return` | same document, negative movement |
| `delivery` | Delivery Note | same role |
| `work_order` | Work Order | same role |
| `job_card` | Job Card | same role |
| `print_job` | Subcontracting Order | ours is lighter: goods never leave stock |
| `cash_voucher` | Payment Entry | links directly to `sales_order` or supplier documents; posts no general-ledger entry |
| `stock_ledger_entry` | Stock Ledger Entry | same role |
| `stock_balance` | Bin | same role, derived |
| `print_tool` | Asset | ours keeps the last location of a cylinder only |
| `scrap` | Item, with its own Item Group | one item in kilograms; sold via `PT` (`scrap_sale` category) + stock adjustment |
| `projected_qty` | Projected Qty | same formula, derived and never stored |
| — | no sales backorder document | an undelivered remainder is the open order at `To Deliver`, tracked by delivered percentage |
| zero stock | Allow Negative Stock, off by default | v3 never allows it: the delivery is refused, the order is not |

| v3 state | ERPNext status |
| :--- | :--- |
| `draft` | Draft, docstatus 0 |
| `sale` | To Deliver, docstatus 1 |
| `ready` | Ready |
| `in_progress` | In Process |
| `done`, `closed`, `received` | Completed, Closed |
| `full` | Delivered |
| `completed` | Completed and paid |
| `cancel` | Cancelled, docstatus 2 |

v3 does **not** adopt ERPNext's `docstatus` integers. The two columns above are a translation aid for
reading ERPNext source, not a field in the v3 schema.

Projected quantity is `actual + planned + requested + ordered − reserved − reserved for production`, where
planned is work ordered but not yet made and ordered is purchased but not yet received
([ERPNext: Projected Quantity](https://docs.frappe.io/erpnext/projected-quantity), read 2026-11-02). That
is where a shortage meets its incoming supply; v3 adds no shortage state and no backorder document of its
own.

## 18. Sign-in labels

The sign-in screen is the first screen, so its wording is named here. The code is English and the label is
Vietnamese, like every other screen label.

| Code | Label |
| :--- | :--- |
| `sign_in` | Đăng nhập |
| `sign_out` | Đăng xuất |
| `phone_number` | Số điện thoại |
| `password` | Mật khẩu |
| `wrong_credentials` | Sai số điện thoại hoặc mật khẩu |
| `account_locked` | Tài khoản đã bị khoá |
| `no_permission` | Không có quyền |
| `change_password` | Đổi mật khẩu |
| `current_password` | Mật khẩu hiện tại |
| `new_password` | Mật khẩu mới |
| `confirm_password` | Xác nhận mật khẩu mới |
| `must_change_password` | Bạn phải đổi mật khẩu trước khi tiếp tục |
| `password_mismatch` | Mật khẩu xác nhận không khớp |
| `current_password_wrong` | Mật khẩu hiện tại không đúng |
| `change_password_failed` | Không đổi được mật khẩu |

## 19. Phone labels

Phone button labels. Codes are English and labels Vietnamese, as for every screen.

| Code | Label |
| :--- | :--- |
| `phone_claim` | Nhận thẻ |
| `phone_resume` | Tiếp tục |
| `phone_report` | Báo số lượng |
| `phone_complete_step` | Hoàn thành bước |
| `phone_receipt_draft` | Nháp phiếu nhận |
| `phone_delivery_draft` | Nháp phiếu giao |
| `desktop_receipt_post` | Nhập kho |
| `desktop_delivery_confirm` | Xác nhận giao |

A phone button whose Vietnamese label already has a row does not get a second row. The pause button shows the label of job card `paused` (§2.2) and the supplier return button shows the label of `supplier_return` / `Phiếu trả hàng` (§2.3, §14). `warehouse` saves strictly drafts (`Nháp phiếu nhận`, `Phiếu trả hàng` draft, `Nháp phiếu giao`); `accountant` and `director` confirm `Nhập kho` and `Xác nhận giao` on Desktop.

The report label is Báo số lượng. Báo số tốt is not used.

## 20. Partner master labels

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `partner_name` | Tên đối tác | The party's name on the partner master. Acts as the daily short-name. |
| `full_name` | Tên pháp lý đầy đủ | The party's legal full name for official documents, contracts, and e-invoices. Optional shared identity on the partner. |
| `tax_code` | Mã số thuế | The party's tax code. Optional shared identity on the partner; an empty value is valid. |
| `partner_role` | Vai trò | The `customer` or `supplier` role of the partner. The checkboxes reuse the `customer` and `supplier` rows. |
| `partner_kind` | Loại NCC | The supplier role's `material` or `silk` kind. |
| `create_partner` | Thêm đối tác | The button that stores a new partner. |
| `deactivate_partner` | Ngưng dùng | The button that removes a partner from the active list. |
| `payment_mode` | Hình thức trả | One payment mode, stored per role; the customer role and the supplier role each carry one. |
| `salesperson_id` | Nhân viên phụ trách | The employee who owns the customer role. |
| `save` | Lưu | The button that stores an edit. |
| `active` | Đang dùng | A partner that appears in the active list. |
| `inactive` | Đã ngưng | A partner that left the active list. |

## 21. Material labels

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `material_name` | Tên vật tư | The material's name on the material master. |
| `create_material` | Thêm vật tư | The button that stores a new material. |

## 23. Screen refusal and unlock labels

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `back_to_home` | Về trang chủ | The link on a refusal page that returns to the employee's own screens. |
| `unlock_locked_account` | Mở khoá tài khoản | The Director's one-click action on the locked row of the `employee` tab of the `catalog` screen. It unlocks that employee's phone. |
| `unlock_done` | Đã mở khoá | The result shown after the unlock row is written. |
| `unlock_not_locked` | Tài khoản không bị khoá | The result when the row holds no lock by the time the unlock lands, so nothing is written. |

The screen refusal is owned by [roles.md §3](roles.md#3-screen-access--mobile-floor-constraints) and the unlock by
[roles.md §3](roles.md#3-screen-access--mobile-floor-constraints).

## 24. Material groups and units

Optional descriptive fields on the `material` master, owned by
[catalog.md §2](catalog.md). Every field accepts an empty value, stored as no value.

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `material_group` | Nhóm | The usage group of a material. One of the five group codes below. Process loss is never a group: waste is computed on the run and enters no stock (§14). |
| `material_spec` | Quy cách | The free-text spec of a material, trimmed, at most 200 characters. |
| `material_unit` | Đơn vị tính | The measurement unit a material is counted in (`m/kg/cái/cuộn`), disambiguated from accounting unit `Đơn vị` (`unit` in §22). |
| `film` | Màng | Film and sheet goods. A `material_group` value. |
| `chemical` | Keo và hóa chất | Glue and chemicals. A `material_group` value. |
| `packaging` | Bao bì đóng gói | Packing goods. A `material_group` value. |
| `roll` | cuộn | A roll of material. A `material_unit` value alongside `meter`, `kg`, and `piece` from §3. Never a product group unit. |

`accessory` (Phụ kiện) and `scrap` (Phế liệu) are `material_group` values through their existing
rows in §7 and §17; `meter` (m), `kg` (kg), and `piece` (cái) are `material_unit` values through
their existing rows in §3.

## 25. System refusal codes and Vietnamese UI messages

Every business rejection maps one English code to one Vietnamese refusal message shown in UI `AlertStrip`/banner.

| Code | Vietnamese UI Label / Error Message | Meaning |
| :--- | :--- | :--- |
| `invalid_customer` | Khách hàng không hợp lệ hoặc đã ngừng hoạt động | Customer does not exist or status is inactive |
| `empty_order` | Đơn hàng phải có ít nhất 1 dòng sản phẩm | Order has no lines |
| `line_missing_price` | Dòng hàng chưa có đơn giá | Order line lacks unit price |
| `invalid_unit_price` | Đơn giá phải là số nguyên lớn hơn 0 và không thấp hơn giá niêm yết (với Túi NGCS của Kinh doanh) | Invalid unit price or `tui_ngcs` below `selling_price` |
| `mixed_print_type` | Một đơn hàng chỉ dùng duy nhất một kiểu in | Order mixes incompatible `print_type` values |
| `product_not_saleable` | Sản phẩm sản xuất chưa có định mức BOM | Manufactured product lacks active BOM (checked upfront or at `POST /route` for `laminated_pouch`) |
| `missing_brand` | Thiếu thông tin thương hiệu in ấn | Line requires brand info |
| `missing_route` | Thiếu tuyến gia công cho túi ghép | Laminated pouch missing route before `PO`/`SX` |
| `mixed_route` | Đơn hàng không được trộn nhiều tuyến khác nhau | Order contains multiple incompatible product groups/routes |
| `missing_design_file` | Đơn hàng in mới hoặc tái bản chỉnh sửa chưa có file thiết kế | `new_print` or `reprint_edit` order lacks design file |
| `reprint_lock_unresolved` | Đơn in lại không tìm thấy file thiết kế cũ | Cannot resolve historical design file |
| `print_tool_unpaid` | Bắt buộc thanh toán 100% tiền trục in trước khi làm trục | 100% cylinder cost must be paid before order |
| `gate1_prepaid_unpaid` | Khách trả trước chưa thanh toán đủ tiền cọc Gate 1 | Gate 1 requires deposit before PO/SX |
| `gate2_receivable_unpaid` | Khách trả trước còn công nợ chưa thanh toán | Gate 2 requires 0 receivable before accessory steps / delivery confirmation |
| `line_locked_by_child` | Dòng đơn hàng đã phát sinh lệnh SX, PO, gửi in hoặc giao hàng | Line locked because child documents exist |
| `live_children` | Cần hủy các chứng từ con đang hoạt động trước khi hủy đơn | Confirmed `sale` order cannot cancel while live children exist |
| `negative_stock` | Tồn kho không đủ để xuất | Stock balance cannot go negative |
| `silk_job_pending` | Túi vẫn đang ở xưởng in lụa, chưa thể giao | Delivery blocked while silk print job is out |
| `invalid_lanes` | Khổ màng vào nhỏ hơn khổ thành phẩm | Input web width narrower than finished width |
| `invalid_return_qty` | Số lượng trả/hủy vượt quá số lượng cho phép | Return/damage quantity exceeds received, delivered, or sent allowance |
| `insufficient_raw_material` | Không đủ vật tư trong kho để khởi động lệnh | BOM materials missing in warehouse |
| `duplicate_name` | Tên đã tồn tại trong hệ thống | Name folded key clashes |
| `invalid_partner_role` | Đối tác phải có ít nhất 1 vai trò | Partner requires customer or supplier role |
| `no_permission_postpaid` | Chỉ Giám đốc mới có quyền đổi sang trả sau | Only Director changes customer payment mode |
| `missing_bom` | Sản phẩm chưa được thiết lập BOM | Product missing BOM |
| `invalid_tool_code` | Mã trục in chỉ chấp nhận [A-Z0-9_-] | Tool code contains illegal characters |
| `no_permission` | Bạn không có quyền thực hiện hành động này | User lacks action permission |
| `second_role` | Mỗi nhân viên chỉ được giữ đúng 1 vai trò | User cannot hold multiple roles |
| `duplicate_phone` | Số điện thoại đã được đăng ký | Phone number taken |
| `director_not_assignable` | Không thể gán vai trò Giám đốc từ màn hình | Director chair cannot be assigned |
| `invalid_voucher_amount` | Số tiền chứng từ phải lớn hơn 0 | Voucher amount must be positive |
| `allocation_exceeds_amount` | Tổng tiền phân bổ vượt quá số tiền của phiếu | Sum of allocations exceeds voucher amount |
| `over_refund_exceeds_credit` | Số tiền hoàn vượt quá số thu dư hoặc chưa phân bổ | Refund exceeds available unallocated/overpaid balance |
| `no_permission_refund` | Chỉ Giám đốc mới được duyệt phiếu chi hoàn cọc | Only Director approves refund PC |
| `invalid_voucher_state` | Không thể sửa hoặc phân bổ trên phiếu đã hủy | Voucher is in cancel state |
| `settled_month_locked` | Kỳ Máy thổi đã kết sổ, không thể thêm/sửa/hủy chứng từ hoặc kết chuyển lại | Settled `blowing_machine` month and settlement vouchers are permanently locked |
| `po_has_posted_receipts` | Cần lập Phiếu trả hàng cho số đã nhập trước khi hủy đơn mua hàng | `PO` cannot cancel while `receipt_done` `PN` exists |
| `work_order_has_output` | Lệnh sản xuất đã có sản lượng báo cáo, không thể hủy lệnh | Ready/running `SX` cannot cancel after step output is recorded |
| `print_job_has_returns` | Phiếu gửi in đã ghi nhận trả/hư hỏng, không thể hủy phiếu | Sent `IN` cannot cancel after returns or write-offs are recorded |

