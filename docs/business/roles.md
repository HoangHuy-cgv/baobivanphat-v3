# Roles & permissions specification

Defines user personas, access boundaries, explicit action permissions matrix, and mobile floor operational constraints.

---

## 1. Concrete personas & devices

Factory operates without generic `admin` superusers. The Director holds top authority.

| Role (`role`) | Vietnamese Label | Primary Device | Operational Boundary |
| :--- | :--- | :--- | :--- |
| `director` | Giám đốc | Desktop | Commercial & financial control, pricing `Xin giá` (`quotation`), customer payment mode switches to `postpaid` or `credit`, cash refund approval, `Máy thổi` 50/50 settlement, cancellation of active orders, account unlock. |
| `workshop_manager` | Quản lý xưởng | Desktop | Prices `Xin giá` (`unit_price`, `MOQ`, cylinder/plate fees; rejects quote if unfeasible), sets `Tuyến` on `laminated_pouch`, issues `SX` work orders, schedules `Bước làm` cards, maintains products/BOM/tools/employees; ERPNext `Manufacturing User` (**does NOT create/edit/cancel `Đơn hàng`**, zero `IN` access). |
| `accountant` | Kế toán | Desktop | Cash vouchers (`PT`/`PC`), payables/receivables, `Máy thổi` 50/50 settlement, `PO`/`PN`/`PX` & Thanh Tùng silk subcontracting (`IN`), confirmed `sale` edits before child docs, partner supplier role, catalog pricing/tools, creates/converts `Xin giá` & `Đơn hàng`. |
| `sales` | Kinh doanh | Desktop | Own `Đối tác` (`customer`-role, `salesperson_id === me.id` on `/catalog`), `Xin giá` (`pending_price` create/edit & convert on own customers), `Đơn hàng` (`draft` create/edit & `Chốt đơn` on catalog items; `tui_ngcs >= selling_price`), design files, `PT` drafts (and cancel own unposted `draft` `PT` inside `Đơn hàng`), read-only `PX` inspection (`Đơn hàng`). |
| `warehouse` | Thủ kho | Phone (planned `/floor/inventory`) | Physical inventory counts & proof photos saved as `receipt_draft` and `Phiếu trả hàng` draft, and completing a delivery by attaching the signed-slip photo (`delivery_done`); zero `IN` access, zero prices. The phone route is not mounted yet. |
| `technician` | Kỹ thuật | Phone (planned `/floor/job`) | Machine execution: claims assigned `Bước làm` cards, pauses/resumes, reports good output and end-of-run scrap. The phone route is not mounted yet. |
| `worker` | Công nhân | Phone (`/me`) | Mobile floor helper: personal account (`/me`), receives salary via `PC` `salary` vouchers. |

---

## 2. Explicit action matrix

Conforms to ERPNext Role Permissions model: permissions are strictly explicit (`yes`, `scoped`, `no`). Numeric rank-ladder auto-inheritance is banned.

| Business Action | Director | Workshop Manager | Accountant | Sales | Warehouse | Technician | Worker |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create / edit `Xin giá` spec (`pending_price`) | yes | no | yes | own | no | no | no |
| Enter / reject price & `MOQ` on `Xin giá` (`pending_price -> priced / rejected`) | yes | yes | no | no | no | no | no |
| Mark `priced` `Xin giá` declined (`rejected`) / Cancel own unconverted quote | yes | no | yes | own | no | no | no |
| Convert `priced` `Xin giá` -> `Product` + `Đơn hàng` (`CONVERT_TO_ORDER`) | yes | no | yes | own | no | no | no |
| Create / edit `Đơn hàng` (`draft`, catalog items only) | yes | no | yes | own (`tui_ngcs >= list`) | no | no | no |
| Confirm / Submit `Đơn hàng` (`draft -> sale` after Gate 1) | yes | no | yes | own | no | no | no |
| Create / edit partner customer role (`Đối tác`) | yes | no | no | own | no | no | no |
| Create / edit supplier role / material | yes | no | yes (supplier + identity) | no | no | no | no |
| Create / edit product, spec, or BOM | yes | yes | yes | no | no | no | no |
| Set product selling price & `tui_ngcs` silk print price | yes | no | yes | no | no | no | no |
| Create / edit `print_tool` (`Trục in`) master | yes | yes | yes | no | no | no | no |
| Deactivate partner / product / material | yes | no | no | no | no | no | no |
| Hire / move role / deactivate employee (non-director) | yes | yes | yes | no | no | no | no |
| Attach / replace design file (before child `PO`/`IN`/`SX` or on `draft`) | yes | no | yes | own | no | no | no |
| Edit confirmed `sale` order (before live child `PO`/`SX`/`IN`/`PX`) | yes | no | yes | no | no | no | no |
| Approve the post-sale cylinder charge on a `sale` order (not built; [BACKLOG.md](../BACKLOG.md)) | yes | no | yes | no | no | no | no |
| Set / switch `Tuyến` (`laminated_pouch` before live `PO`/`SX`) | yes | yes | no | no | no | no | no |
| Cancel `draft` `DH` / Cancel `draft` `SX` | yes | `SX` only | `DH` only | own `DH` | no | no | no |
| Cancel confirmed `sale` order (`DH`) | yes | no | no | no | no | no | no |
| Switch customer payment mode to `postpaid` or `credit` (`set_customer_to_postpaid`) | yes | no | no | no | no | no | no |
| Record money-in cash voucher (`PT`) | yes | no | yes | draft only | no | no | no |
| Cancel own `draft` `PT` / Approve `PT` & `Phân bổ` | yes | no | yes | own `draft` cancel | no | no | no |
| Record cash out voucher (`PC`) & `Máy thổi` 50/50 | yes (posts at once) | no | yes (`unapproved`, Y11) | no | no | no | no |
| Approve cash out voucher (`PC`) `unapproved -> posted` | yes | no | no (Y11) | no | no | no | no |
| Create cash refund (`PC` `customer_refund`) | yes | no | yes | no | no | no | no |
| Approve cash refund (`PC` `customer_refund`) | yes | no | no | no | no | no | no |
| Create / edit purchase order (`PO`) & close short (`Chốt nhận đủ`) | yes | no | yes | no | no | no | no |
| Draft receipt `PN` / `Phiếu trả hàng` (`is_return`) on phone | no | no | no | no | yes | no | no |
| Record a direct stock adjustment on `/inventory` (`record_stock_adjustment`) | yes | no | yes | no | no | no | no |
| Post receipt `PN` (`Nhập kho`, 1-step Desktop or approve phone draft) / `Phiếu trả hàng` (R2 photo) | yes | no | yes | no | no | no | no |
| Dispatch / reconcile Thanh Tùng silk print (`IN`) | yes | no | yes | no | no | no | no |
| Create / approve work order (`SX`) | yes | yes | no | no | no | no | no |
| Report a machine `Bước làm` card (Desktop `/production`; phone `/floor/job` planned) | yes | yes | no | no | no | yes | no |
| Draft delivery note (`PX` `delivery_draft`) | yes | no | yes | no | yes | no | no |
| Complete delivery with the signed-slip photo (`PX` `Xác nhận giao`) | yes | no | yes | no | yes | no | no |
| Replace the delivery proof photo while `delivery_draft` | own upload | no | own upload | no | own upload | no | no |
| View customer prices & order balances | yes | yes (`Xin giá` pricing; read-only on `DH`) | yes | own | no | no | no |
| View supplier prices & payables | yes | no | yes | no | no | no | no |
| Unlock locked employee account | yes | no | no | no | no | no | no |

Cash-out approval follows `v3-spend-before-approval-2026-11-16`; the `unapproved` cells ship with Y11, and until then an accountant `PC` posts on create ([money.md §2.1](money.md)). A count stays optional and untimed (`v3-stock-count-is-optional-2026-11-16`), and the direct adjustment that records one follows `v3-inventory-direct-adjustment-2026-11-19`. Replacing a delivery proof photo follows `v3-delivery-proof-photo-2026-11-16`; [flow.md §4.1](flow.md) owns the rule. Approving the post-sale cylinder charge follows `v3-post-sale-cylinder-approvers-2026-11-17`; [money.md §3.1](money.md) owns the rule. The charge document and approval path are not built; [BACKLOG.md](../BACKLOG.md) tracks them.

---

## 3. Screen access & mobile floor constraints

Desktop screens (`8` nav hubs + footer `/me`): `Danh mục` (`/catalog`: `director`, `workshop_manager`, `accountant`, `sales` own `Đối tác` tab only), `Xin giá` (`/quotations`: `director`, `workshop_manager`, `sales`, `accountant`), `Đơn hàng` (`/sales`: `director`, `accountant`, `sales`, `workshop_manager`), `Mua hàng` (screen `purchase`, `/purchase`: `director`, `accountant`; `PO`, `PN`, and `IN`; the `/api/purchase` API is mounted and the screen is not), `Kho` (`/inventory`: `director`, `accountant`; the balance, stock-card, and direct-adjustment endpoints of `/api/inventory` are mounted and the screen is a Stage 1 stub; `PX` and scrap sale are not built), `Sản xuất` (`/production`: `director`, `workshop_manager`; the board, drawer, and `/api/production` are mounted; the phone `/floor/job` is not), `Tài chính` (`/money`: `director`, `accountant`), `Máy thổi` (`/blowing`: `director`, `accountant`), and `Công và lương` (`/me`: all 7 roles).

### 3.1 Single role invariant
* One employee holds exactly one role (`400 second_role`).
* Login phone number is unique across employees (`409 duplicate_phone`).
* The Director chair is immutable and cannot be reassigned via employee master (`400 director_not_assignable`).

### 3.2 Mobile floor constraints
* Floor roles (`warehouse`, `technician`, `worker`) will route to dedicated standalone phone views (`390×844`, no desktop sidebar). `/floor/inventory` and `/floor/job` are planned and not mounted; Desktop `/production` is mounted:
  * `warehouse` (planned `/floor/inventory`): Physical receipt and supplier-return drafts (`receipt_draft`, `Phiếu trả hàng` draft) awaiting Accountant/Director approval, and completing a delivery with the signed-slip photo. The phone page holds no stock count; a count is entered directly on Desktop `/inventory` by the accountant or the director. Zero `IN` actions, zero prices.
  * `technician` (planned `/floor/job`, `/floor/job/:id`): Assigned `Bước làm` cards, good output & end-of-run scrap reporting. Zero prices (`workshop_manager` and `director` manage cards on Desktop `/production`, and a technician will use a Telegram `/floor/job/:id` link).
  * `worker` (`/me`): Personal `Công và lương` payout list.
* If the warehouse phone is lost or broken, the accountant drafts a receipt, a supplier return, or a delivery note on a desktop, as rows §2 grant; the draft-and-post rules do not change. A direct stock adjustment is one of them: the accountant or the director records it on `/inventory` ([supply.md §2](supply.md)).
* Offline behavior (`v3-phone-offline-readonly-2026-11-02`): Live network connection required for mutations; offline saves fail explicitly with `"Mất kết nối. Cần có mạng để lưu."` (no silent background write queue; photo uploads retry up to 3 times keeping drafts open on failure, and an interrupted upload starts again rather than resuming).

---

## 4. Refusal cases summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `403` | `no_permission` | Actor lacks explicit action permission in matrix. |
| `400` | `second_role` | Attempting to assign multiple roles to one user. |
| `409` | `duplicate_phone` | Phone number already registered to another employee. |
| `400` | `director_not_assignable` | Attempting to assign Director role via staff management screen. |
