# Catalog Specification (Partners, Products, Materials, BOM & Tooling)

Defines master records, naming invariants, single active BOM, tooling, and pouch specification matrices.

---

## 1. Partner Master (`partner` — `DT-NNNNN`)

One row per party, holding role `customer`, role `supplier`, or `both`.

### 1.1 Schema & Invariants

| Field | Required | Invariant & Semantic Meaning |
| :--- | :--- | :--- |
| `code` | Yes | Unique ID: `DT-NNNNN` (5 digits). System-allocated, immutable. |
| `name` | Yes | Short trading name, max 200 chars. Unique after folding whitespace and case. |
| `full_name` | No | Legal corporate entity name for invoices and contracts. Fallback to `name`. |
| `tax_code` | No | Corporate tax identification number. |
| `role` | Yes | Bitmask or set: `customer`, `supplier`, or `both`. |
| `customer_payment_mode` | Customer | `prepaid` (default) or `postpaid`. **Director authority exclusively required to switch mode**. |
| `assigned_salesperson` | Customer | Employee ID of the commercial account owner (`sales` views/edits own customers and locks this field to self). |
| `supplier_kind` | Supplier | `material` (raw film/resin/parts) or `silk` (Thanh Tung silk shop). |
| `supplier_payment_mode` | Supplier | `prepaid` or `postpaid` (`silk` is always `postpaid`). |
| `status` | Yes | `active` or `inactive`. Deactivation preserves row history; hard deletes forbidden. |

### 1.2 Operational Rules
1. **Decoupled Balances**: Customer receivables and supplier payables operate independently and never auto-net.
2. **Director Role Switch**: Director may create or toggle both roles (`both`) in a single atomic transaction.
3. **Role-Scoped Partial Edits (`C2`)**: `sales` views/edits `customer` fields on own customers + shared identity; `accountant` views/edits `supplier` fields + shared identity. Client omits unowned fields; server preserves unowned columns on dual-role partners and refuses `403 no_permission` if an unowned field is submitted.
4. **Audit Trail**: Every field modification writes a before/after entry to `change_log` (supplier-section `change_log` rows are stripped for `sales`).

---

## 2. Products (`product` — `SP-NNNNN`) & Materials (`material` — `NVL-NNNNN`)

### 2.1 Name Invariants & Casing
* **Case-Preservation**: User casing is stored exactly as typed to preserve technical abbreviations (`PE`, `HDPE`, `OPP`, `PA`, `MPET`, `TNHH`, `CP`) and mixed-case brands (`PET K560 12mic`). Automatic title-casing is banned.
* **Uniqueness via Folded Key**: Case and extra whitespace are collapsed to a folded key. Clashing names refuse with `409 duplicate_name`.

### 2.2 Single Active BOM Architecture (`bom`)
* **Single Editable BOM**: Each product maintains one current active BOM (`product_component`).
* **In-Place Modification**: Component changes update current lines directly and log to `change_log`. Immutable multi-versioning (`v1, v2, v3`) is deleted.
* **Order Snapshot**: Sales orders and work orders snapshot the active BOM at confirmation/kickoff time, isolating existing production runs from subsequent catalog edits.
* **Mandatory BOM Scope**: Required at `Chốt đơn` (`confirmGate`) for fixed-group items needing manufacturing/accessories (`laminated_roll`, `tui_ngcs`; `single_film_pouch` needs none). For `laminated_pouch` (`route: null` at `Chốt đơn`), BOM is enforced when QLSX or Director picks `Tuyến` (`in_house`, `combine`, or `trading` with `tag`) via `POST /api/sales/orders/:id/route` (`400 product_not_saleable`).

---

## 3. Tooling Master (`print_tool`)

Rotogravure printing cylinders owned by customers.

### 3.1 Schema
* `code`: Physical cylinder engraving code (`Mã khắc trục`, matching `[A-Z0-9_-]`, unique). Editable if mistyped; shown directly on lists.
* `product_name`: Target printed product. Multiple cylinders may share a product name.
* `customer_id`: Owning customer (`null` allowed for carried-over sets pending assignment).
* `current_location`: One of the 5 locations (`Kho Vạn Phát`, `Trang Tín`, `Kiến Tâm`, `Tuệ Nhi`, `Khách đang giữ`).

### 3.2 Invariants
* Cylinder engraving fee (`Số trục × Đơn giá trục`) requires 100% customer payment before cylinder procurement (`Gate 1` `print_tool_unpaid`).
* Tooling records never interact with warehouse stock ledgers (`TRUC-NNNNN`, circumference, and color-count fields were removed by `v3-print-tool-real-fit-2026-11-05`).

---

## 4. Pouch Specification Matrix

| Pouch Style (`pouch_style`) | Seal Type (`seal_type`) | Closure (`closure`) | Features (`features`) |
| :--- | :--- | :--- | :--- |
| `three_side_seal` | `none` | `open`, `zipper`, `spout` | `tear_notch`, `hang_hole`, `tag` |
| `stand_up_pouch` | `none` | `open`, `zipper`, `spout` | `tear_notch`, `hang_hole`, `tag` |
| `side_gusset` | `back_center`, `back_offset` | `open`, `spout` | `tear_notch`, `handle` |
| `four_side_seal` | `none` | `open` | `tear_notch`, `tag` |
| `flat_bottom` | `none` | `open`, `zipper`, `slider` | `tear_notch`, `handle`, `tag` |

---

## 5. Refusal Cases Summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `409` | `duplicate_name` | Name clashes with existing row after folding case and spacing. |
| `400` | `invalid_partner_role` | Attempting to create a partner with zero roles. |
| `403` | `no_permission_postpaid` | Non-Director attempting to assign `postpaid` mode to customer. |
| `400` | `missing_bom` | Manufactured product line lacks an active BOM. |
| `400` | `invalid_tool_code` | Cylinder code contains characters outside `[A-Z0-9_-]`. |
