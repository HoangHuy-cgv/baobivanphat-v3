# v3 glossary

One concept, one English code, one Vietnamese label. Backend and agent text use the code. The UI shows the label.

A row is the only place a name is decided. Renaming anything here needs a new row in `docs/decisions.tsv`.

Read this file before naming anything. Do not invent a second label for a concept that already has a row.

Every identifier that appears in backticks in `docs/business` has a row here, or a row in
[glossary-allowlist.tsv](glossary-allowlist.tsv) with a reason, an owner and an expiry. An identifier is a lowercase snake_case name of three or more
characters, or an uppercase code prefix of two to four letters. `node scripts/check-glossary.mjs` fails the
build on an identifier with neither, and `node scripts/check-allowlists.mjs` fails a row with no owner, a
reason under 10 characters, or an expired date.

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
| `cash_voucher` | Phiếu thu / Phiếu chi | Money in or out. `kind` is `receive` or `pay`. Origin is `auto` or `manual`. | settled |
| `wallet_allocation` | Gán tiền vào đơn | Moves collected money from the customer wallet onto one order. | settled |
| `stock_ledger_entry` | — | One signed stock movement. The only source of truth for quantity. | settled |
| `stock_balance` | Tồn kho | Cached balance derived from the ledger. Never written by hand. | settled |
| `partner` | Đối tác | One party. Holds the `customer` role, the `supplier` role, or both, and carries one `DT` code. | settled |
| `customer` | Khách hàng | The customer role of a partner. The buyer of an order. Holds its own payment mode and salesperson. | settled |
| `supplier` | Nhà cung cấp | The supplier role of a partner. Buyer of nothing; sells material or silk work. Holds its own kind and payment mode. The cylinder maker is not a v3 supplier. | settled |
| `product` | Sản phẩm | Something sold to a customer. Owns spec and BOM. | settled |
| `product_spec` | Quy cách sản phẩm | The product's physical spec: group, style, seal, closure, features, dimensions, print type, accessories, cut pitch, both widths. The order line copies it at creation. | settled |
| `bom` | Định mức vật tư | Material consumption per unit of one product, one layer per row. Lists layers; reserves no stock. | settled |
| `product_component` | Dòng định mức | One material row inside one saved BOM version. Links a `material` row and stores the quantity per unit; the unit is derived from the product group and never stored on the row. | settled |
| `material` | Vật tư | Something bought and consumed. Film, accessories, packaging. | settled |
| `print_tool` | Trục in | The customer's rotogravure cylinder, bought outside the app. Keeps its last location only. An offset plate is not a row here. | settled |
| `employee` | Nhân viên | One person, at most one role. A floor helper has none. | settled |

## 2. Document states

States are prefixed by document where the same word would otherwise mean two things.

### 2.1 Sales order

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Báo giá nháp | Quotation. Same record, no product code yet, a line may have no price. |
| `sale` | Đã chốt | Customer agreed. Product code exists. Receivable opens. |
| `full` | Đã giao đủ | **Computed, never stored.** Delivered quantity reached the locked quantity, or the ordered quantity when no lock exists. Money may still be owed. |
| `completed` | Hoàn thành | **Computed, never stored.** The order is `full` **and** nothing is left to collect. Only this closes it |
| `cancel` | Đã hủy | Terminal. |

Rejection is not a state and not a note. A rejected draft simply stops being priced, and is deleted after 15 days.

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
workshop manager, the accountant and the Director may set it ([flow.md §4.4](flow.md#44-execution)).

Work-order states follow decision `v3-no-reservation-issue-at-submit-2026-11-01` and replace v2's `mo_draft / confirmed / progress`.

A supplier return is not a separate document: it is a `receipt` with `is_return` and `return_against`, so it
uses the receipt states ([supply.md §5.5](supply.md#55-supplier-returns)).

## 22. Accounting unit

Rules live in [unit.md](unit.md). The six rows below carry the operator approved labels.

| Code | Label | Meaning | Status |
| :--- | :--- | :--- | :--- |
| `unit` | Đơn vị | The accounting unit dimension. Every `stock_ledger_entry`, every `cash_voucher`, and every document carries exactly one. Two values: `van_phat` and `blowing_machine`. | settled |
| `van_phat` | Vạn Phát | Vạn Phát as a unit value: the host. Holds the money and collects and pays on the machine behalf. | settled |
| `blowing_machine` | Máy thổi | The blowing machine as a unit value: the dependent unit. Buys its own resin, sells to Vạn Phát and to Tuệ Nhi at the same price with no markup, has no legal identity and no bank account. | settled |
| `unit_settlement` | Quyết toán tháng | The monthly settlement document. One per month. Reads the `unit_result` and posts it in two halves, to Vạn Phát and to Tuệ Nhi. | settled |
| `unit_result` | Kết quả tháng | The machine revenue minus its cost for one month. Zero after its `unit_settlement` posts. | settled |
| `internal_account` | Công nợ nội bộ | The reciprocal internal account between the machine and Vạn Phát. Not zeroed at settlement, because the machine keeps its own stock. | settled |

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
([supply.md §5.5](supply.md#55-supplier-returns), [flow.md §6](flow.md#6-deliveries)).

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

A box is not a unit. One box holds **500 pouches**; the app stores pieces and shows boxes only at the silk
boundary.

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
| `lanes` | Số làn | Derived, never typed: `web_width_mm / finished_width_mm`. |

`Khổ nguyên liệu` and `Khổ thành phẩm` are printed as adjacent rows on Vietnamese slitting-machine
specifications, and converters use "chia khổ thành phẩm" for the slitting output. The roll pair is **cuộn
mẹ** and **cuộn con**. The app uses **Số làn** because the same field also counts bag lanes across a web.

Stocked colours, for `tui_ngcs` only, from the v2 to v3 migration map
([supply.md §2](supply.md#2-product-spec-and-bom)):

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

Only `laminated_pouch` has a route. QLSX picks it before the material need and before any purchase, and it locks immediately. Every other group has a fixed branch: a roll buys printed film, `single_film_pouch` buys plain pouches against the order, `tui_ngcs` takes stock from Vạn Phát and buys nothing.

## 4. Work order origins

| Origin | Label | Belongs to | Input | Output | Trigger |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `sales` | Lệnh cho đơn | One `sales_order_line` | Material issued for that order | Delivered to the customer | QLSX creates it when material is in stock |
| `stock` | Lệnh bổ sung tồn | Warehouse report, no sales order | Material bought by a `stock` purchase order | Returns to `stock_balance` | Stock hits its floor; warehouse reports; accountant buys; QLSX creates the order |

`stock` origin exists because `tui_ngcs` is manufactured for inventory, not for one customer. The same origin covers any product the company decides to build ahead of demand.

A `sales`-origin work order always carries accessory steps after the quantity lock. A `stock`-origin order never does; accessories belong to the customer's order.

QLSX decides the quantity of a `stock` work order. v3 has no automatic reorder point and no suggested quantity: the warehouse reports a shortage, and QLSX sets the run size.

A `stock` work order builds the `tui_ngcs` product itself and puts it in stock. There is no separate half-finished SKU: the bag before the silk print is the same product, held in stock before printing.

A work order does **not** reserve material. Submitting it issues what it needs and stock drops at once. If stock cannot cover the issue, the submit is refused and the work order stays `draft`. There is no `waiting_materials` state.

## 5. Pouch styles

The pouch is five fields, not one. Full matrix and compatibility rules: `docs/business/pouch-matrix.md`.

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

`tui_ngcs` is fixed to `stand_up_pouch`. A pouch is five fields: style, seal, closure, features, and group — see `pouch-matrix.md`.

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
| `plain_film` | Màng trơn | Shared stock; bought on the `order` when an order needs it, otherwise on `stock`. |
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
([supply.md §8.2](supply.md#82-target-width-and-cut-pitch)). Scrap is weighed at the end of a run on that
machine, not inside the report.

## 10. Money

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `amount_to_collect` | Tổng cần thanh toán | `order_total` before the quantity lock, `settlement_total` after. |
| `order_paid` | Đã thu | Money allocated from the wallet onto this order. |
| `order_receivable` | Còn phải thu | `amount_to_collect - order_paid`, never below zero. |
| `wallet_balance` | Đã thu chưa gán | Received minus allocated minus refunded. One per customer. |
| `order_total` | — | Goods plus tool, plus VAT. |
| `settlement_total` | — | Recomputed on the locked quantity. |
| `quantity_lock` | Khóa số lượng | The accountant fixes the deliverable quantity. No override. |
| `invoiced` | Đã xuất hóa đơn | A flag only. No number, no date, no file. |
| `missing_price` | Thiếu giá | Derived flag: a goods line has no unit price. Never a column. |
| `quantity_locked` | Đã chốt số lượng | Derived flag: the line has a quantity lock. Never a column. |

Collection labels, read from the three amounts and never stored:

| Label | Shown when |
| :--- | :--- |
| Chưa thu | nothing allocated to the order |
| Đã cọc | partially allocated before delivery |
| Đã thu một phần | partially allocated after delivery |
| Đã thu đủ | allocated equals the amount to collect |
| Hoàn tiền | money was refunded |

`missing_price` (a goods line has no unit price) and `quantity_locked` are derived flags, never columns.

Cash kinds: `receive` (Phiếu thu), `pay` (Phiếu chi). Never `receipt` and never `payment` — those two words belong to goods and to nothing else in v3.
Cash origin: `auto` (sinh tự động), `manual` (nhập tay).

Voucher prefixes: `PT` for money in, `PC` for money out.

| Cash category | Label |
| :--- | :--- |
| `customer_receipt` | Thu khách |
| `wallet_topup` | Nạp ví |
| `supplier_payment` | Trả tiền NCC |
| `customer_refund` | Hoàn khách |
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

Rank, scope, device and the no-Admin rule are owned by [roles.md §1](roles.md#1-roles-and-rank).

| Screen code | Label |
| :--- | :--- |
| `me` | Công và lương |
| `catalog` | Danh mục |
| `sales` | Bán hàng |
| `purchase` | Mua hàng |
| `production` | Sản xuất |
| `inventory` | Kho |
| `money` | Tài chính |

Which role opens which screen is owned by [roles.md §3](roles.md#3-screen-access).

The v2 screen codes `orders` and `finance` are retired.

## 14. Stock movement kinds

| Code | Label | Triggered by |
| :--- | :--- | :--- |
| `receipt` | Nhập hàng | Goods receipt posted |
| `issue` | Xuất kho | Material consumed by a work order |
| `issue_return` | Nhập lại | Unused material returned from a work order |
| `scrap_in` | Nhập phế liệu | Scrap weighed at the end of a run |
| `transfer_out` | Chuyển đi | Goods moved to the silk shop, still on hand |
| `transfer_in` | Chuyển về | Goods returned from the silk shop |
| `delivery` | Xuất giao | A delivery posted with goods leaving; a return posts no movement |
| `supplier_return` | Trả hàng NCC | Supplier return posted |
| `adjustment` | Điều chỉnh | Manual count correction |
| `print_writeoff` | Hủy khi in | Print job write-off |

Stock has two places only: the workshop and the silk shop. A transfer moves quantity between them and
leaves the total unchanged. Waste creates no movement; scrap does: one `scrap_in` row in kilograms per run.

Stock groups:

| Stock group | Label |
| :--- | :--- |
| `stock_pouch` | Túi tồn |
| `material` | Nguyên vật liệu |
| `accessory` | Phụ kiện |
| `scrap` | Phế liệu |

Waste has no group, because waste never enters stock. v2 named the first one `tui_ngcs`; v3 names it by
what it holds.

## 15. Codes

| Code | Label | Pattern | Reset |
| :--- | :--- | :--- | :--- |
| `master_code` | Mã danh mục | `PREFIX-NNNNN` | never |
| `document_code` | Mã chứng từ | `PREFIX-YYMM-NNN` | monthly |
| `wip_code` | Mã bán thành phẩm | `BTP-[MO]-[step]` | per work order |

Who may issue a code, when a number is spent, and what a retry returns is
[platform.md §1](platform.md#1-codes).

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
| `PL` | `scrap_sale` |
| `QT` | `unit_settlement` |

Never parse a code to infer an attribute. Read the stored field.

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
| `cash_voucher` | Payment Entry | ours posts no general-ledger entry |
| `wallet_allocation` | — | no ERPNext equivalent; ours only |
| `stock_ledger_entry` | Stock Ledger Entry | same role |
| `stock_balance` | Bin | same role, derived |
| `print_tool` | Asset | ours keeps the last location of a cylinder only |
| `scrap` | Item, with its own Item Group | one item in kilograms; no BOM, no purchase |
| `scrap_sale` | Delivery Note + Sales Invoice | stands alone: no order, no partner |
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
| `phone_receipt` | Nhập kho |
| `phone_delivery` | Giao hàng |
| `phone_boxes` | Số thùng |

A phone button whose Vietnamese label already has a row does not get a second row. The pause button shows the
label of job card `paused` (§2.2) and the supplier return button shows the label of `supplier_return` (§14).
Both buttons use the existing code and the existing row.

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

The screen refusal is owned by [roles.md §3](roles.md#3-screen-access) and the unlock by
[roles.md §5](roles.md#5-sign-in-and-lockout).

## 24. Material groups and units

Optional descriptive fields on the `material` master, owned by
[catalog.md §2](catalog.md#2-material-master). Every field accepts an empty value, stored as no value.

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `material_group` | Nhóm | The usage group of a material. One of the five group codes below. Process loss is never a group: waste is computed on the run and enters no stock (§14). |
| `material_spec` | Quy cách | The free-text spec of a material, trimmed, at most 200 characters. |
| `material_unit` | Đơn vị | The unit a material is counted in. One of the four unit codes below. A material unit is descriptive only; §3 owns the product group units. |
| `film` | Màng | Film and sheet goods. A `material_group` value. |
| `chemical` | Keo và hóa chất | Glue and chemicals. A `material_group` value. |
| `packaging` | Bao bì đóng gói | Packing goods. A `material_group` value. |
| `roll` | cuộn | A roll of material. A `material_unit` value alongside `meter`, `kg`, and `piece` from §3. Never a product group unit. |

`accessory` (Phụ kiện) and `scrap` (Phế liệu) are `material_group` values through their existing
rows in §7 and §17; `meter` (m), `kg` (kg), and `piece` (cái) are `material_unit` values through
their existing rows in §3.
