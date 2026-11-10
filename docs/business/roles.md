# Roles & Permissions Specification

Defines user personas, access boundaries, explicit action permissions matrix, and mobile floor operational constraints.

---

## 1. Concrete Personas & Devices

Factory operates without generic `admin` superusers. The Director holds top authority.

| Role (`role`) | Vietnamese Label | Primary Device | Operational Boundary |
| :--- | :--- | :--- | :--- |
| `director` | Giám đốc | Desktop | Commercial & financial control, customer payment mode switches (`prepaid` <-> `postpaid`), cash refund approval, `Máy thổi` 50/50 settlement, cancellation of active orders, account unlock. |
| `workshop_manager` | Quản lý xưởng | Desktop | Sets `Tuyến` on `laminated_pouch`, issues `SX` work orders, schedules `Bước làm` cards, maintains products/BOM/tools/employees; ERPNext `Manufacturing User` (`without editing order prices`, no `IN` access). |
| `accountant` | Kế toán | Desktop | Cash vouchers (`PT`/`PC`), payables/receivables, `Máy thổi` 50/50 settlement, `PO`/`PN`/`PX` & Thanh Tùng silk subcontracting (`IN`), pre-child confirmed `sale` edits, partner supplier role, catalog pricing. |
| `sales` | Kinh doanh | Desktop | Own `Đối tác` (`customer`-role, `salesperson_id === me.id` on `/catalog`), quotation drafts (`draft`), `Chốt đơn`, `PT` drafts, read-only `PX` inspection (`Đơn hàng`). |
| `warehouse` | Thủ kho | Phone (`/floor/inventory`) | Physical inventory counts & proof photos saved strictly as `receipt_draft`, `Phiếu trả hàng` draft, and `delivery_draft`; zero `IN` access, zero posting/prices. |
| `technician` | Kỹ thuật | Phone (`/floor/job`) | Machine execution: claims assigned `Bước làm` cards, pauses/resumes, reports good output and end-of-run scrap. |
| `worker` | Công nhân | Phone (`/me`) | Mobile floor helper: personal account (`/me`), receives salary via `PC` `salary` vouchers. |

---

## 2. Explicit Action Matrix

Conforms to ERPNext Role Permissions model: permissions are strictly explicit (`yes`, `scoped`, `no`). Numeric rank-ladder auto-inheritance is banned.

| Business Action | Director | Workshop Manager | Accountant | Sales | Warehouse | Technician | Worker |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create / edit quotation draft (`DH`) | yes | no | yes | own | no | no | no |
| Create / edit partner customer role (`Đối tác`) | yes | no | no | own | no | no | no |
| Deactivate partner / product / material / employee | yes | yes (employee non-director) | yes (employee non-director) | no | no | no | no |
| Create / edit supplier role / material | yes | no | yes (supplier + identity) | no | no | no | no |
| Create / edit product, spec, or BOM | yes | yes | yes | no | no | no | no |
| Set product selling price | yes | no | yes | no | no | no | no |
| Attach / replace order design file | yes | no | yes | own | no | no | no |
| Enter / approve draft line price | yes | no | yes | `tui_ngcs >= selling_price` | no | no | no |
| Edit confirmed order (before child `PO`/`SX`/`IN`/`PX`) | yes | no | yes | no | no | no | no |
| Set / switch `Tuyến` (`laminated_pouch` before `PO`/`SX`) | yes | yes | no | no | no | no | no |
| Cancel `draft` `DH` / Cancel `draft` `SX` | yes | `SX` only | `DH` only | own `DH` | no | no | no |
| Cancel confirmed `sale` order (`DH`) | yes | no | no | no | no | no | no |
| Switch customer payment mode (`prepaid` ↔ `postpaid`) | yes | no | no | no | no | no | no |
| Record money-in voucher (`PT`) | yes | no | yes | draft only | no | no | no |
| Approve / post money-in voucher (`PT`) & `Phân bổ` | yes | no | yes | no | no | no | no |
| Record / approve payment voucher (`PC`) & `Máy thổi` 50/50 | yes | no | yes | no | no | no | no |
| Create cash refund (`PC` `customer_refund`) | yes | no | yes | no | no | no | no |
| Approve cash refund (`PC` `customer_refund`) | yes | no | no | no | no | no | no |
| Create purchase order (`PO`) | yes | no | yes | no | no | no | no |
| Draft receipt `PN` / `Phiếu trả hàng` (`is_return`) | yes | no | yes | no | yes | no | no |
| Post receipt `PN` (`Nhập kho`) / `Phiếu trả hàng` | yes | no | yes | no | no | no | no |
| Dispatch / reconcile Thanh Tùng silk print (`IN`) | yes | no | yes | no | no | no | no |
| Create / approve work order (`SX`) | yes | yes | no | no | no | no | no |
| Claim / report machine `Bước làm` card | yes | yes | no | no | no | yes | no |
| Draft delivery note (`PX` `delivery_draft`) | yes | no | yes | no | yes | no | no |
| Confirm delivery departure (`PX` `Xác nhận giao`) | yes | no | yes | no | no | no | no |
| View customer prices & order balances | yes | yes (no edit) | yes | own | no | no | no |
| View supplier prices & payables | yes | no | yes | no | no | no | no |
| Manage employee master / unlock accounts | yes (+ unlock) | yes (non-director) | yes (non-director) | no | no | no | no |

---

## 3. Screen Access & Mobile Floor Constraints

Desktop screens (`5` nav hubs + footer `/me`): `Đơn hàng` (`/sales`: `director`, `accountant`, `sales`, `workshop_manager`), `Kho & Mua hàng` (`/inventory`: `director`, `accountant`), `Sản xuất` (`/production`: `director`, `workshop_manager`), `Tài chính` (`/money`: `director`, `accountant`), `Danh mục` (`/catalog`: `director`, `workshop_manager`, `accountant`, `sales` own `Đối tác` tab only), and `Công và lương` (`/me`: all 7 roles).

### 3.1 Single Role Invariant
* One employee holds exactly one role (`400 second_role`).
* Login phone number is unique across employees (`409 duplicate_phone`).
* The Director chair is immutable and cannot be reassigned via employee master (`400 director_not_assignable`).

### 3.2 Mobile Floor Constraints
* Floor roles (`warehouse`, `technician`, `worker`) route directly to dedicated standalone phone views (`390×844`, no desktop sidebar):
  * `warehouse` (`/floor/inventory`): Physical inventory scan/count and proof photo drafts (`receipt_draft`, `Phiếu trả hàng` draft, `delivery_draft`) awaiting Accountant/Director approval. Zero `IN` actions, zero prices.
  * `technician` (`/floor/job`, `/floor/job/:id`): Assigned `Bước làm` cards, good output & end-of-run scrap reporting. Zero prices.
  * `worker` (`/me`): Personal `Công và lương` payout list.
* Offline behavior (`v3-phone-offline-readonly-2026-11-02`): Live network connection required for mutations; offline saves fail explicitly with `"Mất kết nối. Cần có mạng để lưu."` (no silent background write queue; photo uploads retry up to 3 times keeping drafts open on failure).

---

## 4. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `403` | `no_permission` | Actor lacks explicit action permission in matrix. |
| `400` | `second_role` | Attempting to assign multiple roles to one user. |
| `409` | `duplicate_phone` | Phone number already registered to another employee. |
| `400` | `director_not_assignable` | Attempting to assign Director role via staff management screen. |
