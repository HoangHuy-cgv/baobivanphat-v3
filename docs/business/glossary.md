# V3 glossary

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
| `quotation` | Phiếu xin giá | Request for price on uncataloged or unpriced products (UI screen: `Xin giá`, code `BG-YYMM-NNN`). Converts via `make_sales_order` into catalog `product` row(s) and a `sales_order`. | settled |
| `quotation_line` | Dòng xin giá | One product spec requested on a `quotation` before catalog SKU creation. | settled |
| `sales_order` | Đơn hàng | The root commercial order for already-cataloged, priced products. One `DH` code from creation. Holds commercial terms and owns child documents. Carries `quotation_id` when converted from `Xin giá` and `amended_from` when replacing a cancelled order. | settled |
| `sales_order_line` | Dòng hàng | One catalog product on one order. Carries the spec snapshot, unit price, and the quantity ledger. | settled |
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
| `product` | Sản phẩm | Something sold to a customer. Owns spec, `selling_price`, and BOM. Custom groups (`laminated_pouch`, `laminated_roll`) belong to one owning `customer` (`customer_id`); stocked/bulk groups (`tui_ngcs`, `single_film_pouch`) remain shared (`customer_id = null`). | settled |
| `product_spec` | Quy cách sản phẩm | The product's physical spec: group, style, seal, closure, features, dimensions, print type, accessories, cut pitch, both widths. The order line copies it at creation. | settled |
| `bom` | Định mức vật tư | Material consumption per unit of one product, one layer per row. Lists layers; reserves no stock. | settled |
| `product_component` | Dòng định mức | One material row on the product's current BOM. Links a `material` row and stores the quantity per unit. The unit comes from the product group and is not stored on the row. | settled |
| `material` | Vật tư | Something bought and consumed. Film, accessories, packaging. | settled |
| `print_tool` | Trục in | The customer's rotogravure cylinder, bought outside the app. Keeps its last location only. Applied only on `rotogravure` (`new_print` / no existing cylinder). An offset `plate` (`Khuôn in`) is never a row here. | settled |
| `brand` | Thương hiệu | Single brand attribute on bulk stocked orders (`tui_ngcs`, `single_film_pouch`). One order/quotation carries one brand; `partner.brands_json` stores suggestions only. Never call it `nhãn hàng` or `nhãn hiệu`. | settled |
| `employee` | Nhân viên | One person, at most one role. A floor helper has none. | settled |

## 2. Document states

States are prefixed by document where the same word would otherwise mean two things.

### 2.1 Quotation (`Xin giá`)

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `pending_price` | Chờ tính giá | Sales, Accountant, or Director submitted product specs; awaiting QLSX (`workshop_manager`) or Director pricing, MOQ, and cylinder/plate fee. |
| `priced` | Đã có giá | Prices, MOQ, and first-order cylinder/plate charges entered; ready for customer review and conversion to `Product` + `Đơn hàng`. |
| `converted` | Đã chuyển đơn | Terminal. Converted via `make_sales_order` into catalog product(s) (`SP-NNNNN`) and a draft `Đơn hàng` (`DH-YYMM-NNN`). |
| `rejected` | Từ chối | Terminal. Rejected during pricing or declined by customer; remains on `Xin giá`. |
| `expired` | Hết hạn | Terminal 15 days after pricing if unconverted; remains on `Xin giá`. |
| `cancel` | Đã hủy | Terminal manual close; remains on `Xin giá`. |

### 2.2 Sales order (`Đơn hàng`)

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `draft` | Chờ cọc | Commercial order (ERPNext `Draft`, docstatus 0) for already-cataloged, priced products awaiting Gate 1 deposit / `Chốt đơn`. Never used as an unpriced inquiry or quotation. |
| `sale` | Đã chốt | Customer ordered and Gate 1 passed (ERPNext `To Deliver`, docstatus 1). Receivable ledger opens; child `PO`/`IN`/`SX` unlocked. |
| `full` | Đã giao đủ | **Computed, never stored.** Delivered quantity reached the settled quantity (`produced > 0 ? produced : ordered`). Order remains open in `Đang xử lý` while money is still owed (`order_receivable > 0`), including `credit`. |
| `completed` | Hoàn thành | **Computed, never stored.** The order is `full` **and** `order_receivable === 0` (for every customer payment mode). Only this closes it. |
| `cancel` | Đã hủy | Terminal. |

A rejected or unconverted customer inquiry stays on `Xin giá` (`quotation`) and never creates a `sales_order`.

### 2.3 Document states (`purchase_order`, `receipt`, `delivery`, `print_job`, `work_order`, `cash_voucher`, `job_card`)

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
workshop manager and the Director may set it ([flow.md §3.2](flow.md)).

Work-order states follow decision `v3-no-reservation-issue-at-submit-2026-11-01` and replace v2's `mo_draft / confirmed / progress`.

A supplier return is not a separate document: it is a `receipt` with `is_return` and `return_against`, so it
uses the receipt states ([supply.md §1.2](supply.md)).

### 2.4 Document label rule

Every document label is `Đơn | Phiếu | Lệnh` plus its object (screen menu labels stay concise, e.g., `Xin giá`, `Đơn hàng`). Never a bare object, never two labels for one document.

| Code | Label | Never call it |
| :--- | :--- | :--- |
| `quotation` | Phiếu xin giá | Báo giá nháp (screen label is `Xin giá`) |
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

### 2.5 Return reasons

A return carries one reason and one photo, whichever side it comes from
([supply.md §1.2](supply.md), [flow.md §4.2](flow.md)).

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `wrong_spec` | Sai quy cách | The goods do not match the agreed spec. |
| `damaged` | Hư hỏng | The goods arrived damaged. |
| `print_error` | Lỗi in | A print defect on the goods. |

## 3. Product groups, units, routes

| Code | Label | Unit | Precision (`quantity_micros` scale `1_000_000`) | Customer Scope | Workshop |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `laminated_pouch` | Túi màng ghép | `piece` | Integer (`micros % 1_000_000 === 0`) | 1 owning `customer` (`customer_id`) | Depends on `Tuyến` (`route`) |
| `laminated_roll` | Cuộn màng ghép | `meter` | Decimals `> 0` (up to 6 decimal places) | 1 owning `customer` (`customer_id`) | Laminate, slitting inside `laminate` step |
| `single_film_pouch` | Túi màng đơn | `kg` | Decimals `> 0` (up to 6 decimal places) | Shared (`customer_id = null`) | None |
| `tui_ngcs` | Túi nước giặt có sẵn (NGCS) | `piece` | Integer (`micros % 1_000_000 === 0`) | Shared (`customer_id = null`) | Accessory only, or stock replenishment |

Multi-line rule: both `Xin giá` and `Đơn hàng` allow **multiple product lines** strictly sharing **one `product_group`** and **one `print_type`** (on `Đơn hàng`, also one cohesive `route` when `laminated_pouch` is routed, and pickers filter to items owned by the selected `customer` plus shared bulk items). On the UI, once the first line is added, other group chips lock until lines are cleared.

`tui_ngcs` is a stocked bulk product: a blank laundry-detergent stand-up spout pouch held in inventory across three sizes and eight colours (one SKU per size-colour pair). Customer order flow: issue from stock, send to Thanh Tùng for the customer's silk print, receive, fit spout, fit handle if the spec has one, deliver. It has no order-driven purchase order; the print job is its lock. When stock runs out, QLSX issues a **stock** work order whose output posts `production_in` back to stock.

The difference from a custom pouch, in one line: `tui_ngcs` is a standard factory blank pouch held in stock awaiting customer silk print; a custom `laminated_pouch` or `laminated_roll` is printed with one **customer's** artwork, belongs strictly to that customer (`customer_id`), carries that customer brand inside its product name, and is never shared or stocked. That is why bulk orders (`tui_ngcs`, `single_film_pouch`) require `Thương hiệu`, while custom product orders leave `Thương hiệu` empty.

| Unit code | Label | Used for | Quantity Precision |
| :--- | :--- | :--- | :--- |
| `piece` | túi / cái | bags and counted pieces (`laminated_pouch`, `tui_ngcs`) | Positive whole integer only (`quantity_micros % 1_000_000 === 0`) |
| `meter` | m | film and rolls, always metres (`laminated_roll`, `printed_film`, `laminate` cards) | Positive number (up to 6 decimals via `quantity_micros`) |
| `kg` | kg | `single_film_pouch` & `scrap` | Positive number (up to 6 decimals via `quantity_micros`) |

`cái` is banned as a code. It survives only as a label word. No product group uses a roll unit.

| Route code | Label | Meaning |
| :--- | :--- | :--- |
| `in_house` | Tự sản xuất | Buy printed film for this order, take plain film from stock, run laminate then cut. |
| `combine` | Kết hợp | Buy semi-finished printed pouches, accessory steps only. |
| `trading` | Thương mại | Buy finished pouches. Only a tag puts it through the workshop. |

### Run widths & cut pitch

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `web_width_mm` | Khổ nguyên liệu | Width of the film the machine takes in; the parent roll. |
| `finished_width_mm` | Khổ thành phẩm | Width the customer receives, fixed by the product spec. |
| `lanes` | Số làn | Derived, never typed: `Math.floor(web_width_mm / finished_width_mm) >= 1`. |
| `cut_pitch_mm` | Bước cắt | Cut repeat length per bag in millimetres (`PO`/`SX` theoretical yield = `finished_meter * 1000 / cut_pitch_mm`). |

`Khổ nguyên liệu` and `Khổ thành phẩm` are printed as adjacent rows on Vietnamese slitting-machine
specifications, and converters use "chia khổ thành phẩm" for the slitting output. The roll pair is **cuộn
mẹ** and **cuộn con**. The app uses **Số làn** because the same field also counts bag lanes across a web.

Stocked colours, for `tui_ngcs` only (`catalog.md §4` / `decisions.tsv` `v3-ngcs-eight-colours-2026-11-06`):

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

A `sales`-origin work order carries accessory steps once Gate 2 (`order_receivable = 0` for `prepaid` and `postpaid`; `credit` is exempt) is satisfied. A `stock`-origin order never does; accessories belong to the customer's order.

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

`tui_ngcs` is fixed to `stand_up_pouch`. A pouch is five fields: style, seal, closure, features, and group. See `catalog.md`.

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
| `cylinder` | Trục in | The physical tool for `rotogravure`. Stored as a `print_tool` (`Chưa có trục` / `new_print` only; `reprint` and `reprint_edit` add zero cylinder cost). |
| `plate` | Khuôn in | The lump-sum offset fee charged once on the first `offset` order converted from `Xin giá -> Đơn hàng` (`0` on subsequent direct reorders). Not a `print_tool` and not a stored location. |

A `rotogravure` `new_print` order (or `Chưa có trục` quotation) uses a `cylinder`. A first converted `offset` order carries a `plate` fee and no `print_tool`. The choice follows the print type automatically and is never made manually. `silk_screen` and `no_print` hide and skip both.

| Purchase line kind | Label | Used by |
| :--- | :--- | :--- |
| `printed_film` | Màng in | `laminated_pouch` in_house, `laminated_roll`, a `tui_ngcs` stock run. Unique to one product. |
| `plain_film` | Màng trơn | Shared stock; `stock` origin only. |
| `pouch` | Túi | `combine`, `trading`, `single_film_pouch`. `order` origin only. |
| `accessory` | Phụ kiện | `stock` origin only. |

## 8. Order types

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `new_print` | In mới | New design, needs a new design file and (when `rotogravure` without existing cylinders) a cylinder set. |
| `reprint` | Tái bản | Reprint with existing tools (`0` cylinder/plate fee), auto-reusing the latest design file of that customer/product (plus brand on bulk) or accepting direct design attachment if none exists yet in v3. |
| `reprint_edit` | Tái bản chỉnh sửa | Revised design file (`0` cylinder/plate fee; to engrave a new cylinder set, request `Xin giá` `Chưa có trục`). |

The type (`order_type`) is required on every printed order (`rotogravure`, `offset`, `silk_screen`) and only those three exist. An order with `no_print` hides `Loại đơn`, requires no design file, and adds no tool charge. A new cylinder set may be recorded at any time, with no reason and no approval.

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
([supply.md §4.2](supply.md)). Scrap is weighed at the end of a run on that
machine, not inside the report.

## 10. Money

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `amount_to_collect` | Tổng cần thanh toán | `settlement_total` computed on `settled_qty` per line (`order_total` before production settles). Includes goods, applicable `Trục in` / `Khuôn in`, and VAT at the rate set in Cài đặt. |
| `order_paid` | Đã thu | Net money received strictly on **`state === 'posted'`** `PT` vouchers linked to this order (minus any posted `PC` customer refund linked to this order). Unapproved `draft` `PT`s never count. |
| `order_receivable` | Còn phải thu | `amount_to_collect - order_paid`, never below zero. Open for every customer payment mode once confirmed (`sale`) until settled to `0`. |
| `line_amount` | Thành tiền | `Math.round(quantity * unit_price)` per line (whole đồng per line so displayed line amounts sum strictly to `Tổng tiền`). |
| `goods_amount` | Tổng tiền | Sum of product `Thành tiền` plus tool row (`Trục in` / `Khuôn in`) before VAT. |
| `vat_amount` | VAT 8% | Document VAT. The rate is the fixed rate from `v3-vat-fixed-8-2026-11-02`, currently 8%. The label shows that rate. It is not an input on the order. |
| `order_total` | — | Booked goods (`ordered * unit_price`) plus tool (`Trục in` or `Khuôn in`), plus VAT. |
| `settlement_total` | — | Recomputed automatically from `produced > 0 ? produced : ordered` on each line. |
| `invoiced` | Đã xuất hóa đơn | A flag only. No number, no date, no file. |

Collection labels, read from the three amounts and never stored:

| Label | Shown when |
| :--- | :--- |
| Chưa thu | nothing received on the order |
| Đã cọc | partially paid before delivery |
| Đã thu một phần | partially paid after delivery |
| Đã thu đủ | paid equals the amount to collect |
| Hoàn tiền | money was refunded |

Cash kinds: `receive` (Phiếu thu), `pay` (Phiếu chi). Never `receipt` and never `payment`: those two words belong to goods and to nothing else in v3.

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
| `other` | Thu khác / Chi khác |

`other` reads `Thu khác` on a `PT` and `Chi khác` on a `PC`. The closed list per kind, and which categories take a partner or an allocation, is [money.md](money.md) §1.4.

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
| `postpaid` | Trả sau | Customer: production starts without a deposit, but the goods are paid in full before accessory attachment and before delivery. A `silk` supplier role is always `postpaid`. The Director moves a customer role here manually. |
| `credit` | Ghi nợ | Customer only: the 50% goods deposit is waived and Gate 2 is bypassed, but 100% of cylinder value is still prepaid for `rotogravure`. The goods leave with the receivable open and the order completes when the receivable closes. No credit limit and no due date are tracked. Suppliers never use it. |
| `material` | NCC vật tư | Sells film, accessories, packaging. |
| `silk` | Cơ sở in lụa | The only silk shop is cơ sở in Thanh Tùng. Receives goods for silk printing. Payment is always `postpaid`. |

Brand (`Thương hiệu`) is a JSON list on the partner, not a table: `partner.brands_json`. That list is only a suggestion
when typing a quotation or order. Always use `Thương hiệu` in Vietnamese labels; never use `nhãn hàng` or `nhãn hiệu`.

One document carries **one** `Thương hiệu`. Different brands mean different orders, never two brands on one order.

- Stock goods sold in bulk (`tui_ngcs`, `single_film_pouch`): `Thương hiệu` is required, so orders for different customers can be told apart. Confirming such an order without `Thương hiệu` is refused.
- Custom products made for one customer (`laminated_pouch`, `laminated_roll`): owned by one customer (`customer_id`), the brand is already inside the product name, and the `Thương hiệu` field stays empty.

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
| `technician` | Kỹ thuật |

Rank, scope, device and the no-Admin rule are owned by [roles.md §1](roles.md).

| Screen code | Label |
| :--- | :--- |
| `me` | Công và lương |
| `catalog` | Danh mục |
| `quotations` | Xin giá |
| `sales` | Đơn hàng |
| `production` | Sản xuất |
| `inventory` | Kho & Mua hàng |
| `money` | Tài chính |
| `floor_inventory` | Kho điện thoại (`/floor/inventory`) |
| `floor_job` | Việc máy điện thoại (`/floor/job`) |

Which role opens which screen is owned by [roles.md §3](roles.md#3-screen-access--mobile-floor-constraints).

The v2 screen codes `orders` and `finance`, and separate `purchase` nav link (merged into `inventory`), are retired (`v3-order-centric-desktop-first-2026-11-10`). `quotations` (`Xin giá`) sits directly above `sales` (`Đơn hàng`) in the sidebar (`v3-separate-quotation-screen-xin-gia-2026-11-11`).

## 14. Stock movement kinds

| Code | Label | Triggered by |
| :--- | :--- | :--- |
| `receipt` | Nhập hàng | Goods receipt posted |
| `production_in` | Nhập từ sản xuất | Finished converting output from `SX` (`laminate` on `laminated_roll` or terminal `cut`) |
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

## 15. Codes and change log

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
| `BG` | `quotation` |
| `DH` | `sales_order` |
| `PO` | `purchase_order` |
| `PN` | `receipt` |
| `PX` | `delivery` |
| `SX` | `work_order` |
| `IN` | `print_job` |
| `PT` | `cash_voucher` kind `receive` |
| `PC` | `cash_voucher` kind `pay` |
| `TR` | `cash_transfer` (moving cash between two accounts) |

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
| `cho_coc`, `giao_hang`, `da_giao` as states | `draft` (`Chờ cọc`), `sale`, `delivery_done` |
| `nhãn hàng`, `nhãn hiệu` | `Thương hiệu` |
| `Báo giá nháp` for `sales_order.draft` | `Chờ cọc` (`sales_order.draft`) or `Xin giá` (`quotation`) |
| `cái` as a unit code | `piece` |
| `credit`, `immediate` as **supplier** payment terms | `prepaid`, `postpaid` (customer `credit` is a separate customer mode, never a supplier term) |
| `KH`, `NCC` as master prefixes | `DT` |
| "Còn lại", "Số dư nợ", "Đã thanh toán", "Credit khả dụng" | "Còn phải thu" |
| `TD` voucher prefix | `PT` |
| `waiting_price`, `priced`, `editing` as `sales_order` states | none exist (`quotation` uses `pending_price`, `priced`, `converted`, `rejected`, `expired`, `cancel`) |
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
| `quotation` / `quotation_line` | Quotation / Quotation Item | standalone inquiry before catalog SKU creation; `make_sales_order` creates `Product` + `Sales Order` |
| `product.customer_id` | Party Specific Item / Customer Item | stored directly as nullable `customer_id` on custom `laminated_pouch` & `laminated_roll` products |
| `sales_order` / `sales_order_line` | Sales Order / Sales Order Item | same role |
| `piece` vs `kg`/`meter` quantity rule | UOM `must_be_whole_number` | `piece` requires whole integers; `kg` & `meter` allow positive decimals |
| `purchase_order` | Purchase Order | same role |
| `receipt` | Purchase Receipt | same role, goods only |
| `receipt` with `is_return` | Purchase Receipt with `is_return` | same document, negative movement |
| `delivery` | Delivery Note | same role |
| `work_order` | Work Order | same role |
| `job_card` | Job Card | same role |
| `print_job` | Subcontracting Order | ours is lighter: goods never leave stock |
| `cash_voucher` | Payment Entry | links directly to `sales_order` (`draft` or `sale`) or supplier documents; posts no general-ledger entry |
| `stock_ledger_entry` | Stock Ledger Entry | same role |
| `stock_balance` | Bin | same role, derived |
| `print_tool` | Asset | ours keeps the last location of a cylinder only |
| `scrap` | Item, with its own Item Group | one item in kilograms; sold via `PT` (`scrap_sale` category) + stock adjustment |
| `projected_qty` | Projected Qty | same formula, derived and never stored |
| — | no sales backorder document | an undelivered remainder is the open order at `To Deliver`, tracked by delivered percentage |
| zero stock | Allow Negative Stock, off by default | v3 never allows it: the delivery is refused, the order is not |

| v3 state | ERPNext status |
| :--- | :--- |
| `pending_price`, `priced` | Draft / Open Quotation |
| `draft` (`Chờ cọc`) | Draft, docstatus 0 |
| `sale` (`Đã chốt`) | To Deliver, docstatus 1 |
| `ready` | Ready |
| `in_progress` | In Process |
| `done`, `closed`, `received`, `converted` | Completed, Closed, Ordered |
| `full` | Delivered |
| `completed` | Completed and paid |
| `cancel`, `rejected`, `expired` | Cancelled / Lost / Expired, docstatus 2 |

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

A phone button whose Vietnamese label already has a row does not get a second row. The pause button shows the label of job card `paused` (§2.3) and the supplier return button shows the label of `supplier_return` / `Phiếu trả hàng` (§2.4, §14). `accountant` saves strictly drafts (`Nháp phiếu nhận`, `Phiếu trả hàng` draft, `Nháp phiếu giao`) and attaches the signed photo that marks a delivery note delivered; `director` confirms `Nhập kho` on Desktop.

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

## 22. Accounting unit

Rules live in [money.md §6](money.md). The rows below carry the operator approved labels (`Tuệ Nhi` is the 50/50 operating partner on `Máy thổi`; statutory inter-unit debt accounts `TK 136/336` are excluded).

| Code | Label | Meaning | Status |
| :--- | :--- | :--- | :--- |
| `unit` | Đơn vị | The accounting unit dimension (ERPNext Accounting Dimension). Every `stock_ledger_entry`, every `cash_voucher`, and every document carries exactly one. Two values: `van_phat` and `blowing_machine`. | settled |
| `van_phat` | Vạn Phát | Vạn Phát as a unit value: the host. Holds the bank/cash accounts and shares monthly `Máy thổi` P&L 50/50 (taking the odd `1đ` remainder). | settled |
| `blowing_machine` | Máy thổi | Independent operating unit sharing Vạn Phát bank/cash accounts; handles blowing-machine resin `PO`/`PN` and `PT`/`PC` operating flows, splitting monthly operating P&L 50/50 with `Vạn Phát` / `Tuệ Nhi`. (`Đơn hàng` orders fulfill under `van_phat`.) | settled |
| `unit_result` | Kết quả tháng | Monthly accrual result: invoiced film sales to `Vạn Phát` and `Tuệ Nhi` minus invoiced resin, power, water, wages, and other costs. Split 50/50 (odd `1đ` to `Vạn Phát`), then locked by a close row. Cash collected or paid does not change it and closing creates no voucher. | settled |
| `blowing_fund` | Quỹ Máy thổi | The running balance of `posted` `blowing_machine` `PT` minus `PC`, including payouts and contributions. It is a fund balance, not a bank balance, it can be negative while `Vạn Phát` has advanced costs, and it does not have to reach zero. | settled |
| `blowing_close` | Chốt sổ Máy thổi | The month lock that stores revenue, cost, result, and each owner's share, then blocks every `blowing_machine` document dated in that month. It creates no cash voucher and changes no fund. | planned |
| `blowing_payout` | Rút lãi Máy thổi | A real cash event after the close: `PC` (`other`) tagged `blowing_machine` and `settlement_month`, one per owner, never above the remaining share. `Vạn Phát`'s part is an internal reallocation; `Tuệ Nhi`'s part is real cash. | planned |

## 23. Screen refusal and unlock labels

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `back_to_home` | Về trang chủ | The link on a refusal page that returns to the employee's own screens. |
| `unlock_locked_account` | Mở khoá tài khoản | The Director's one-click action on the locked row of the `employee` tab of the `catalog` screen. It unlocks that employee's phone. |
| `unlock_done` | Đã mở khoá | The result shown after the unlock row is written. |
| `unlock_not_locked` | Tài khoản không bị khoá | The result when the row holds no lock by the time the unlock lands, so nothing is written. |

The screen refusal is owned by [roles.md §3](roles.md#3-screen-access--mobile-floor-constraints) and the unlock action by [roles.md §1–§2](roles.md).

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

## 25. System refusal codes and vietnamese UI messages

Every business rejection maps one English code to one Vietnamese refusal message shown in UI `AlertStrip`/banner.

| Code | Vietnamese UI Label / Error Message | Meaning |
| :--- | :--- | :--- |
| `quotation_not_found` | Không tìm thấy phiếu xin giá | Quotation ID does not exist |
| `invalid_quotation_state` | Trạng thái phiếu xin giá không cho phép thao tác | Action disallowed in current quotation state |
| `quotation_not_convertible` | Phiếu xin giá chưa có giá, đã hết hạn hoặc đã chuyển đơn | Quotation cannot convert outside `priced` or past expiry |
| `invalid_moq` | Số lượng tối thiểu (MOQ) không hợp lệ | MOQ must be positive (and integer for `piece`) |
| `below_moq` | Số lượng đặt nhỏ hơn số lượng tối thiểu (MOQ) đã có giá | Order/conversion quantity is below quoted MOQ |
| `invalid_customer` | Khách hàng không hợp lệ hoặc đã ngừng hoạt động | Customer does not exist or status is inactive |
| `invalid_customer_product` | Sản phẩm thiết kế riêng thuộc về khách hàng khác | Custom `laminated_pouch`/`laminated_roll` product belongs to another customer |
| `empty_order` | Đơn hàng hoặc phiếu xin giá phải có ít nhất 1 dòng sản phẩm | Order or quotation has no lines |
| `line_missing_price` | Dòng hàng chưa có đơn giá | Order/quotation line lacks unit price |
| `invalid_quantity` | Số lượng phải lớn hơn 0 (túi phải là số nguyên) | Quantity `<= 0` or fractional on integer `piece` group |
| `invalid_unit_price` | Đơn giá phải là số nguyên lớn hơn 0 và không thấp hơn giá niêm yết (với Túi NGCS của Kinh doanh) | Invalid unit price or `tui_ngcs` below `selling_price` |
| `invalid_tool_charge` | Phí trục hoặc khuôn in không hợp lệ cho loại đơn này | Cylinder/plate fee invalid for current `print_type` / `order_type` |
| `mixed_product_group` | Một đơn hàng hoặc phiếu xin giá chỉ gồm sản phẩm cùng nhóm | Lines mix incompatible `product_group` values |
| `mixed_print_type` | Một đơn hàng hoặc phiếu xin giá chỉ dùng duy nhất một kiểu in | Lines mix incompatible `print_type` values |
| `mixed_spec` | Hàng đặt riêng trong cùng phiếu phải cùng một quy cách (chỉ khác mẫu in) | Custom `laminated_pouch`/`laminated_roll` lines mix incompatible physical specs |
| `product_not_saleable` | Sản phẩm sản xuất chưa có định mức BOM | Manufactured product lacks active BOM (at confirm for `tui_ngcs` or `/route`/`PO`/`SX` for custom items) |
| `missing_brand` | Thiếu thông tin thương hiệu in ấn | Stock bulk line requires `Thương hiệu` |
| `missing_route` | Thiếu tuyến gia công cho túi ghép | Laminated pouch missing `Tuyến` before `PO`/`SX`, or invalid `combine`/`trading` rule |
| `missing_design_file` | Đơn hàng có in cần có file thiết kế | Printed order missing `design_file_key` at Confirm (including `reprint` when no prior history exists) |
| `missing_reason` | Vui lòng nhập lý do thực hiện | Missing required reason on confirmed edit, reject, or cancel |
| `amount_below_paid` | Tổng cần thanh toán không được thấp hơn số tiền đã thu | Edit attempts to drop order value below collected `order_paid` |
| `print_tool_unpaid` | Bắt buộc thanh toán 100% tiền trục in trước khi làm trục | 100% cylinder cost must be paid before Gate 1 passes |
| `gate1_prepaid_unpaid` | Khách trả trước chưa thanh toán đủ tiền cọc Gate 1 | Gate 1 deposit required before Submit (`draft -> sale`) / `PO` / `SX` |
| `gate2_receivable_unpaid` | Khách trả trước còn công nợ chưa thanh toán | Gate 2 requires 0 receivable before accessory steps / delivery confirmation |
| `line_locked_by_child` | Dòng đơn hàng đã phát sinh lệnh SX, PO, gửi in hoặc giao hàng | Line/design locked because live child documents exist |
| `live_children` | Cần hủy các chứng từ con đang hoạt động trước khi hủy đơn | Confirmed `sale` order cannot cancel while live children exist |
| `negative_stock` | Tồn kho không đủ để xuất | Stock balance cannot go negative |
| `silk_job_pending` | Túi vẫn đang ở xưởng in lụa, chưa thể giao | Delivery blocked while silk print job is out |
| `invalid_lanes` | Khổ màng vào nhỏ hơn khổ thành phẩm | Input web width narrower than finished width |
| `invalid_return_qty` | Số lượng trả/hủy vượt quá số lượng cho phép | Return/damage quantity exceeds received, delivered, or sent allowance |
| `insufficient_raw_material` | Không đủ vật tư trong kho để khởi động lệnh | BOM materials missing in warehouse |
| `duplicate_name` | Tên đã tồn tại trong hệ thống | Name folded key clashes |
| `invalid_partner_role` | Đối tác phải có ít nhất 1 vai trò | Partner requires customer or supplier role |
| `no_permission_postpaid` | Chỉ Giám đốc mới có quyền đổi sang trả sau | Only Director changes customer payment mode |
| `invalid_tool_code` | Mã trục in chỉ chấp nhận [A-Z0-9_-] | Tool code contains illegal characters |
| `no_permission` | Bạn không có quyền thực hiện hành động này | User lacks action permission |
| `second_role` | Mỗi nhân viên chỉ được giữ đúng 1 vai trò | User cannot hold multiple roles |
| `duplicate_phone` | Số điện thoại đã được đăng ký | Phone number taken |
| `director_not_assignable` | Không thể gán vai trò Giám đốc từ màn hình | Director chair cannot be assigned |
| `invalid_voucher_amount` | Số tiền chứng từ phải lớn hơn 0 | Voucher amount must be positive |
| `allocation_exceeds_amount` | Tổng tiền phân bổ vượt quá số tiền của phiếu | Sum of allocations exceeds voucher amount |
| `over_refund_exceeds_credit` | Số tiền hoàn vượt quá số thu dư hoặc chưa phân bổ | Refund exceeds available unallocated/overpaid balance |
| `no_permission_refund` | Chỉ Giám đốc mới được duyệt phiếu chi hoàn cọc | Only Director approves refund PC |
| `invalid_voucher_state` | Trạng thái phiếu không cho phép thao tác này | Voucher state does not allow the action |
| `settled_month_locked` | Kỳ Máy thổi đã kết sổ, không thể thêm/sửa/hủy chứng từ hoặc kết chuyển lại | Settled `blowing_machine` month and settlement vouchers are permanently locked |
| `invalid_month` | Tháng kết sổ không hợp lệ hoặc không trước tháng hiện tại | `month` is not `YYYY-MM`, or not earlier than the current ICT month |
| `already_settled` | Tháng này đã kết sổ | A close row already exists for the month |
| `draft_voucher_exists` | Còn phiếu nháp Máy thổi trong tháng, hãy xử lý trước khi kết sổ | A `draft` `blowing_machine` voucher exists in the month being closed |
| `month_not_closed` | Tháng này chưa kết sổ | A close read or a payout names a month with no close row |
| `invalid_close_amount` | Doanh thu và chi phí phải là số nguyên không âm | Close revenue or cost is not a non-negative integer |
| `payout_exceeds_share` | Số tiền vượt quá phần còn lại của chủ sở hữu | Payout or contribution is above the owner's remaining share |
| `invalid_owner` | Chủ sở hữu không hợp lệ | Owner is not `van_phat` or `tue_nhi` |
| `invalid_account` | Tài khoản không hợp lệ | Account is not one of cash, sacom, acb, vietcom |
| `invalid_unit` | Đơn vị không hợp lệ | Accounting unit is not van_phat or blowing_machine |
| `invalid_category` | Phân loại phiếu không hợp lệ cho loại phiếu này | Category is not in the registry for this kind |
| `invalid_kind` | Loại phiếu không hợp lệ | Ledger filter kind is not receive or pay |
| `voucher_not_editable` | Chỉ sửa được phiếu nháp | Edit attempted on a posted or cancelled voucher |
| `invalid_page` | Số trang hoặc số dòng không hợp lệ | Page or limit is outside the accepted range |
| `invalid_span` | Khoảng thời gian không hợp lệ | Ledger time span is not today, week, month, or all |
| `invalid_reference` | Chứng từ tham chiếu không hợp lệ | Allocation reference type cannot be resolved |
| `invalid_allocation` | Phân bổ không hợp lệ | Allocation is malformed or names another partner |
| `invalid_partner` | Đối tác không hợp lệ | Partner is missing, inactive, or the wrong role |
| `invalid_employee` | Nhân viên không hợp lệ | Salary voucher names no employee |
| `refund_target_missing` | Vui lòng chọn đơn hàng hoặc phiếu thu cần hoàn | Refund names neither an order nor a receipt |
| `invalid_counter_account` | Tài khoản nhận phải khác tài khoản xuất | Transfer names the same account twice |
| `order_not_found` | Không tìm thấy đơn hàng | Sales order does not exist |
| `invalid_order_state` | Đơn hàng không cho phép thao tác này | Order is cancelled for this action |
| `voucher_not_found` | Không tìm thấy phiếu | Voucher does not exist |
| `unauthorized` | Phiên đăng nhập đã hết hạn | No signed-in session |
| `po_has_posted_receipts` | Cần lập Phiếu trả hàng cho số đã nhập trước khi hủy đơn mua hàng | `PO` cannot cancel while `receipt_done` `PN` exists |
| `work_order_has_output` | Lệnh sản xuất đã có sản lượng báo cáo, không thể hủy lệnh | Ready/running `SX` cannot cancel after step output is recorded |
| `print_job_has_returns` | Phiếu gửi in đã ghi nhận trả/hư hỏng, không thể hủy phiếu | Sent `IN` cannot cancel after returns or write-offs are recorded |

## 26. Name fields

| Field | Meaning | Where it appears |
| :--- | :--- | :--- |
| `name` | Short name | List rows, drawer titles, sidebar, search, every UI surface |
| `full_name` | Legal name | Printed vouchers, contracts, e-invoices; falls back to `name` when empty |
| `code` | Machine code | Backend links and joins; hidden on UI except the `DH`, `PT`, `PN`, `TR` labels the money drawer and `Phải thu` subtable already allow |

No table keeps a second short-name column. The employee table drops `short_name`: its old `name` becomes `full_name`, its old `short_name` becomes `name`, and the seed and sidebar read `name`. Adding a `short_name` column to a new table is a regression.

