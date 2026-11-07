# Roles & Permissions Specification

Defines user personas, access boundaries, explicit action permissions matrix, and mobile floor operational constraints.

---

## 1. Concrete Personas & Devices

Factory operates without generic `admin` superusers. The Director holds top authority.

| Role (`role`) | Vietnamese Label | Primary Device | Operational Boundary |
| :--- | :--- | :--- | :--- |
| `director` | Giám đốc | Desktop | Commercial & financial control, customer credit overrides, cash refund approval, cancellation of active orders. |
| `workshop_manager` | Quản lý xưởng | Desktop | Work orders (`SX`), machine scheduling, BOM and spec configurations, silk dispatch/returns. |
| `accountant` | Kế toán | Desktop | Cash vouchers (`PT`/`PC`), payables/receivables, supplier purchasing (`PO`/`PN`), catalog pricing. |
| `sales` | Kinh doanh | Desktop | Customer accounts, quotation drafts (`draft`), design file attachments, order tracking. |
| `warehouse` | Thủ kho | Phone | Inventory counts, draft receipts (`PN`) and deliveries (`PX`), silk dispatch counts. |
| `technician` | Kỹ thuật | Phone | Machine execution: claims job cards, reports good output and scrap, pauses/resumes runs. |
| `worker` | Công nhân | Phone | Mobile floor helper: personal account (`me`), receives salary via `PC` `salary` vouchers. |

---

## 2. Explicit Action Matrix

Conforms to ERPNext Role Permissions model: permissions are strictly explicit (`yes`, `scoped`, `no`). Numeric rank-ladder auto-inheritance is banned.

| Business Action | Director | Workshop Manager | Accountant | Sales | Warehouse | Technician | Worker |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Create / edit quotation draft | yes | yes | yes | yes | no | no | no |
| Create / edit partner customer role | yes | no | no | yes | no | no | no |
| Deactivate partner / product / material | yes | no | no | no | no | no | no |
| Create / edit supplier role / material | yes | no | yes | no | no | no | no |
| Create / edit product, spec, or BOM | yes | yes | yes | no | no | no | no |
| Set product selling price | yes | no | yes | no | no | no | no |
| Attach / replace design file | yes | yes | yes | yes | yes | yes | no |
| Enter / approve draft line price | yes | yes | yes | no | no | no | no |
| Edit confirmed order (before child docs) | yes | yes | yes | no | no | no | no |
| Cancel confirmed order | yes | no | no | no | no | no | no |
| Switch customer payment mode (`prepaid` ↔ `postpaid`) | yes | no | no | no | no | no | no |
| Record money-in voucher (`PT`) | yes | no | yes | draft only | no | no | no |
| Approve / post money-in voucher (`PT`) | yes | no | yes | no | no | no | no |
| Record / approve payment voucher (`PC`) | yes | no | yes | no | no | no | no |
| Create cash refund (`PC` `customer_refund`) | yes | no | yes | no | no | no | no |
| Approve cash refund (`PC` `customer_refund`) | yes | no | no | no | no | no | no |
| Create purchase order (`PO`) | yes | no | yes | no | no | no | no |
| Draft receipt PN / supplier return | yes | no | yes | no | yes | no | no |
| Post receipt PN / supplier return | yes | no | yes | no | no | no | no |
| Dispatch silk print job | yes | no | yes | no | yes | no | no |
| Create work order (`SX`) | yes | yes | no | no | no | no | no |
| Claim / report machine job card | yes | yes | no | no | no | yes | no |
| Draft delivery note (`PX`) | yes | no | yes | yes | yes | no | no |
| Confirm delivery departure (`PX`) | yes | no | yes | yes | no | no | no |
| View customer prices & order balances | yes | yes | yes | own | no | no | no |
| View supplier prices & payables | yes | no | yes | no | no | no | no |
| Manage employee master (hire / move / offboard) | yes | yes | yes | no | no | no | no |

---

## 3. Account & Mobile Constraints

### 3.1 Single Role Invariant
* One employee holds exactly one role (`400 second_role`).
* Login phone number is unique across employees (`409 duplicate_phone`).
* The Director chair is immutable and cannot be reassigned via employee master (`400 director_not_assignable`).

### 3.2 Mobile Floor Constraints
* Floor roles (`warehouse`, `technician`, `worker`) access dedicated phone views:
  * `warehouse`: Inventory scan/count, receipt draft, delivery draft, silk dispatch.
  * `technician`: Production cards assigned to operator, output/scrap reporting.
  * `worker`: Personal profile (`me`).
* Offline resilience: Local floor queue buffers mutations during WiFi drops, flushing upon reconnection.

---

## 4. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `403` | `no_permission` | Actor lacks explicit action permission in matrix. |
| `400` | `second_role` | Attempting to assign multiple roles to one user. |
| `409` | `duplicate_phone` | Phone number already registered to another employee. |
| `400` | `director_not_assignable` | Attempting to assign Director role via staff management screen. |
