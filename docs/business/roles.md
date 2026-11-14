# Roles & permissions specification

Defines user personas, access boundaries, explicit action permissions matrix, and mobile floor operational constraints.

---

## 1. Concrete personas & devices

Factory operates without generic `admin` superusers. The Director holds top authority.

| Role (`role`) | Vietnamese Label | Primary Device | Operational Boundary |
| :--- | :--- | :--- | :--- |
| `director` | Giám đốc | Desktop | Commercial & financial control, pricing `Xin giá` (`quotation`), customer payment mode switches (`prepaid` ↔ `postpaid`), cash refund approval, `Máy thổi` 50/50 settlement, cancellation of active orders, account unlock. |
| `workshop_manager` | Quản lý xưởng | Desktop | Prices `Xin giá` (`unit_price`, `MOQ`, cylinder/plate fees; rejects quote if unfeasible), sets `Tuyến` on `laminated_pouch`, issues `SX` work orders, schedules `Bước làm` cards, maintains products/BOM/tools/employees; ERPNext `Manufacturing User` (**does NOT create/edit/cancel `Đơn hàng`**, zero `IN` access). |
| `accountant` | Kế toán | Desktop | Cash vouchers (`PT`/`PC`), payables/receivables, `Máy thổi` 50/50 settlement, `PO`/`PN`/`PX` & Thanh Tùng silk subcontracting (`IN`), confirmed `sale` edits before child docs, partner supplier role, catalog pricing/tools, creates/converts `Xin giá` & `Đơn hàng`. |
| `sales` | Kinh doanh | Desktop | Own `Đối tác` (`customer`-role, `salesperson_id === me.id` on `/catalog`), `Xin giá` (`pending_price` create/edit & convert on own customers), `Đơn hàng` (`draft` create/edit & `Chốt đơn` on catalog items; `tui_ngcs >= selling_price`), design files, `PT` drafts (and cancel own unposted `draft` `PT` inside `Đơn hàng`), read-only `PX` inspection (`Đơn hàng`). |
| `technician` | Kỹ thuật | Phone (`/floor/job`) | Machine execution: claims assigned `Bước làm` cards, pauses/resumes, reports good output and end-of-run scrap. |

---

## 2. Explicit action matrix

Conforms to ERPNext Role Permissions model: permissions are strictly explicit (`yes`, `scoped`, `no`). Numeric rank-ladder auto-inheritance is banned.

| Business Action | Director | Workshop Manager | Accountant | Sales | Technician |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Create / edit `Xin giá` spec (`pending_price`) | yes | no | yes | own | no |
| Enter / reject price & `MOQ` on `Xin giá` (`pending_price -> priced / rejected`) | yes | yes | no | no | no |
| Mark `priced` `Xin giá` declined (`rejected`) / Cancel own unconverted quote | yes | no | yes | own | no |
| Convert `priced` `Xin giá` -> `Product` + `Đơn hàng` (`CONVERT_TO_ORDER`) | yes | no | yes | own | no |
| Create / edit `Đơn hàng` (`draft`, catalog items only) | yes | no | yes | own (`tui_ngcs >= list`) | no |
| Confirm / Submit `Đơn hàng` (`draft -> sale` after Gate 1) | yes | no | yes | own | no |
| Create / edit partner customer role (`Đối tác`) | yes | no | no | own | no |
| Create / edit supplier role / material | yes | no | yes (supplier + identity) | no | no |
| Create / edit product, spec, or BOM | yes | yes | yes | no | no |
| Set product selling price | yes | no | yes | no | no |
| Create / edit `print_tool` (`Trục in`) master | yes | yes | yes | no | no |
| Deactivate partner / product / material | yes | no | no | no | no |
| Hire / move role / deactivate employee (non-director) | yes | no | no | no | no |
| Attach / replace design file (before child `PO`/`IN`/`SX` or on `draft`) | yes | no | yes | own | no |
| Edit confirmed `sale` order (before live child `PO`/`SX`/`IN`/`PX`) | yes | no | yes | no | no |
| Set / switch `Tuyến` (`laminated_pouch` before live `PO`/`SX`) | yes | yes | no | no | no |
| Cancel `draft` `DH` / Cancel `draft` `SX` | yes | `SX` only | `DH` only | own `DH` | no |
| Cancel confirmed `sale` order (`DH`) | yes | no | no | no | no |
| Switch customer payment mode (`prepaid` / `postpaid` / `credit`) | yes | no | no | no | no |
| Record money-in cash voucher (`PT`) | yes | no | yes | draft only | no |
| Cancel own `draft` `PT` / Approve `PT` & `Phân bổ` | yes | no | yes | own `draft` cancel | no |
| Record / approve cash out voucher (`PC`) & `Máy thổi` 50/50 | yes | no | yes | no | no |
| Create cash refund (`PC` `customer_refund`) | yes | no | yes | no | no |
| Approve cash refund (`PC` `customer_refund`) | yes | no | no | no | no |
| Create purchase order (`PO`) | yes | no | yes | no | no |
| Draft receipt `PN` / `Phiếu trả hàng` (`is_return`) | yes | no | yes | no | no |
| Post receipt `PN` (`Nhập kho`) / `Phiếu trả hàng` | yes | no | yes | no | no |
| Dispatch / reconcile Thanh Tùng silk print (`IN`) | yes | no | yes | no | no |
| Create / approve work order (`SX`) | yes | yes | no | no | no |
| Claim / report machine `Bước làm` card (Desktop `/production` or `/floor/job`) | yes | yes | no | no | yes |
| Draft delivery note (`PX` `delivery_draft`) | yes | no | yes | no | no |
| Mark a delivery note delivered (`PX`, attach the signed photo) | yes | no | yes | no | no |
| View customer prices & order balances | yes | yes (`Xin giá` pricing; read-only on `DH`) | yes | own | no |
| View supplier prices & payables | yes | no | yes | no | no |
| Unlock locked employee account | yes | no | no | no | no |

---

## 3. Screen access & mobile floor constraints

Desktop screens (`6` nav hubs + payroll `/luong`): `Danh mục` (`/catalog`: `director`, `workshop_manager`, `accountant`, `sales` own `Đối tác` tab only), `Xin giá` (`/quotations`: `director`, `workshop_manager`, `sales`, `accountant`), `Đơn hàng` (`/sales`: `director`, `accountant`, `sales`, `workshop_manager`), `Kho & Mua hàng` (`/inventory`: `director`, `accountant`), `Sản xuất` (`/production`: `director`, `workshop_manager`), `Tài chính` (`/money`: `director`, `accountant`), and `Công và lương` (`/luong`: all five roles).

### 3.0 Authority rules

* **Only the director changes a role.** Nobody else can move an employee between roles, so no one can widen their own reach.
* **The director may perform any action the accountant or the workshop manager performs.** Every action still records the employee who did it.
* **A leaving employee is locked, never deleted.** The account stops signing in and every document they created keeps their name.
* **Logging is minimal**: who, what, when, on every change. A free-text reason is required only where a rule asks for one (cancelling a posted voucher, a stocktake or cash adjustment).

### 3.1 Single role invariant
* One employee holds exactly one role (`400 second_role`).
* Login phone number is unique across employees (`409 duplicate_phone`).
* The Director chair is immutable and cannot be reassigned via employee master (`400 director_not_assignable`).

### 3.2 Mobile floor constraints
* Floor role (`technician`) routes directly to dedicated standalone phone views (`390×844`, no desktop sidebar):
  * `technician` (`/floor/job`, `/floor/job/:id`): Assigned `Bước làm` cards, good output & end-of-run scrap reporting. Zero prices (`workshop_manager` and `director` can manage cards either on Desktop `/production` or when opening a Telegram `/floor/job/:id` link).
* Offline behavior (`v3-phone-offline-readonly-2026-11-02`): Live network connection required for mutations; offline saves fail explicitly with `"Mất kết nối. Cần có mạng để lưu."` (no silent background write queue; photo uploads retry up to 3 times keeping drafts open on failure).

---

## 4. Refusal cases summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `403` | `no_permission` | Actor lacks explicit action permission in matrix. |
| `400` | `second_role` | Attempting to assign multiple roles to one user. |
| `409` | `duplicate_phone` | Phone number already registered to another employee. |
| `400` | `director_not_assignable` | Attempting to assign Director role via staff management screen. |
