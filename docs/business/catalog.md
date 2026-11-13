# Catalog specification (partners, products, materials, BOM & tooling)

Defines master records, naming invariants, single active BOM, tooling, and pouch specification matrices.

---

## 1. Partner master (`partner`: `DT-NNNNN`)

One row per party, holding role `customer`, role `supplier`, or `both`.

### 1.1 Schema & invariants

| Field | Required | Invariant & Semantic Meaning |
| :--- | :--- | :--- |
| `code` | Yes | Unique ID: `DT-NNNNN` (5 digits). System-allocated, immutable. |
| `name` | Yes | Short trading name, max 200 chars. Unique after folding whitespace and case. |
| `full_name` | No | Legal corporate entity name for invoices and contracts. Fallback to `name`. |
| `tax_code` | No | Corporate tax identification number. |
| `role` | Yes | Bitmask or set: `customer`, `supplier`, or `both`. |
| `customer_payment_mode` | Customer | `prepaid` (default), `postpaid`, or `credit`. **Director authority exclusively required to switch mode**. No credit limit and no due date are tracked; the open receivable is the only control. |
| `assigned_salesperson` | Customer | Employee ID of the commercial account owner (`sales` views/edits own customers and locks this field to self). |
| `supplier_kind` | Supplier | `material` (raw film/resin/parts) or `silk` (Thanh Tung silk shop). |
| `supplier_payment_mode` | Supplier | `prepaid` or `postpaid` (`silk` is always `postpaid`). |
| `status` | Yes | `active` or `inactive`. Deactivation preserves row history; hard deletes forbidden. |

### 1.2 Operational rules
1. **Decoupled Balances**: Customer receivables and supplier payables operate independently and never auto-net.
2. **Director Role Switch**: Director may create or toggle both roles (`both`) in a single atomic transaction.
3. **Role-Scoped Partial Edits (`C2`)**: `sales` views/edits `customer` fields on own customers + shared identity; `accountant` views/edits `supplier` fields + shared identity. Client omits unowned fields; server preserves unowned columns on dual-role partners and refuses `403 no_permission` if an unowned field is submitted.
4. **Audit Trail**: Every field modification writes a before/after entry to `change_log` (supplier-section `change_log` rows are stripped for `sales`).

---

## 2. Products (`product`: `SP-NNNNN`) & materials (`material`: `NVL-NNNNN`)

### 2.0 Units of measure

* Film is counted in **metres** everywhere: purchase (`PO` / `PN`), stock ledger, BOM and sale. A **roll** is packaging, not a unit: one PE roll holds a stated length (for example `6000 m/roll`), and entering whole rolls converts at that stated length.
* Resin and chemicals count in **kg**. Accessories and packaging count in **piece**. Finished `single_film_pouch` sells in **kg**; the other finished pouches sell in **piece**; `laminated_roll` sells in **metre**.
* One item keeps one unit. There is no kg ↔ m² ↔ metre conversion; the only conversion is a roll to its stated length.

### 2.1 Customer ownership (`customer_id`), material structure (`material_spec`), first-order tool lock, status & name invariants
* **Customer Scope (`PartySpecificItem`)**: Custom packaging products (`laminated_pouch`, `laminated_roll`) belong strictly to **one owning customer** (`product.customer_id` FK to `partner`; populated automatically on `Xin giá` conversion or set when creating/editing in `/catalog`; bulk items `tui_ngcs` & `single_film_pouch` must keep `customer_id = null`). Order pickers filter to `product.customer_id === selectedCustomerId` OR shared bulk items. Legacy imported custom rows (`customer_id = null`) remain editable in `/catalog` so an operator can assign their owning customer (`customer_id` locks once referenced on any `sales_order`), and confirming a custom item without `customer_id` auto-binds or refuses until assigned per `flow.md §2.2`.
* **Material Structure (`material_spec`)**: Free-text/normalized layer string (max 200 chars, e.g. `PET / MPET / PE Sữa` for laminated items from 4-layer selection `PET|OPP / AL|MPET / PA / PE Sữa|PE Trong|CPP|MCPP`, or `HD`, `PP`, `PE Sữa`, `PE Trong`, `OPP` for single film), captured strictly on `Xin giá` so Sales supplies missing layer information for workshop pricing. When a quote converts to `product` (`SP-NNNNN`), `product.material_spec` is preserved strictly as an initial read-only reference while no active BOM exists (`bom.length === 0`), and `Danh mục -> Sản phẩm` create/edit forms omit `material_spec` so `BOM` (§2.2) is the single editable source of truth once in the catalog (`v3-material-spec-bom-single-truth-2026-11-12`).
* **Custom Brand Naming**: Newly minted custom SKUs (`laminated_pouch`, `laminated_roll`) belong exclusively to one customer and must contain the customer `Thương hiệu` inside `product.name`.
* **First-Order Offset Plate Protection**: When an `offset` `Xin giá` converts to `Product` + draft `Đơn hàng`, `product.pending_plate_fee` preserves the quoted lump-sum `Khuôn in` until an order carrying it confirms to `sale` (preventing bypass via cancelling the converted draft and opening a zero-fee direct order); once confirmed to `sale`, `pending_plate_fee` clears to `0` so all future reorders carry `0` plate charge.
* **Active Status**: Products and materials carry `status` (`active` or `inactive`; only `director` deactivates). Inactive items leave active order/quote pickers without deleting history.
* **Case-Preservation**: User casing is stored exactly as typed to preserve technical abbreviations (`PE`, `HDPE`, `OPP`, `PA`, `MPET`, `TNHH`, `CP`) and mixed-case brands (`PET K560 12mic`). Automatic title-casing is banned.
* **Uniqueness via Folded Key**: Case and extra whitespace are collapsed to a folded key. Clashing names refuse with `409 duplicate_name`.

### 2.2 Single active BOM architecture (`bom`)
* **Single Editable BOM**: Each product maintains one current active BOM (`product_component`, storing decimal quantities per finished unit in `quantity_micros` scale `1_000_000`).
* **In-Place Modification**: Component changes update current lines directly and log to `change_log`. Immutable multi-versioning (`v1, v2, v3`) is deleted.
* **Order Snapshot**: Sales orders and work orders snapshot the active BOM at confirmation/kickoff time, isolating existing production runs from subsequent catalog edits.
* **Mandatory BOM Scope**: Required at `Chốt đơn` (`confirmGate`) for stocked `tui_ngcs` (`400 product_not_saleable`; `single_film_pouch` needs no BOM). Custom converted/catalog groups (`laminated_pouch` when `workshop_manager`/`director` picks `in_house`/`combine`/`trading+tag` via `POST /route`, and `laminated_roll`) enforce an active BOM before starting `PO` or `SX` (`400 product_not_saleable`), avoiding deposit/confirmation deadlocks on newly converted `Xin giá` SKUs.

---

### 2.3 Pricing

* A colour variant is its own product code with its own stock. Sizes are `nhỏ`, `trung`, `lớn`. Two colours in the same size share one price: the price follows the size, not the colour.
* Product codes are generated by the app; nobody types one. The only hand-typed code in the catalog is the cylinder engraving code (§3). Codes are internal links and stay out of the screen layout.
* Every price — a sale price and a purchase price — is entered **before VAT**. VAT is added once on the order total at the rate in force.
* One catalog price per product. A customer needing a different price for a custom product gets their own product code, because a custom product already belongs to one customer.
* For bulk stock items (`tui_ngcs` = túi nước giặt có sẵn, `single_film_pouch`) the catalog price is a **floor**: staff sell at or above it, never below. Example: a product listed at 9.400đ may be sold at 9.500đ or 9.600đ, never at 9.300đ. There is no per-customer bulk price table, and no discount below the floor.

## 3. Tooling master (`print_tool`)

Rotogravure printing cylinders owned by customers. (Offset `Khuôn in` is never registered here.)

### 3.1 Schema
* `code`: Physical cylinder engraving code (`Mã khắc trục`, matching `[A-Z0-9_-]`, unique). Editable if mistyped; shown directly on lists.
* `product_name`: Target printed product. Multiple cylinders may share a product name.
* `customer_id`: Owning customer (`null` allowed for carried-over sets pending assignment).
* `current_location`: one of five places — `Vạn Phát`, `NCC Kiến Tâm`, `Tuệ Nhi`, `Trang Tín`, `Đã trả khách`. The location answers one question: where must the next print order be sent, and where the cylinder must be picked up from.
* **Cylinders never enter a stock ledger.** The location is a plain field on the cylinder; moving it is an edit, not a receipt or an issue. There is no cylinder in/out document and no cylinder stock count.

### 3.2 Invariants
* Cylinder engraving fee (`Số trục × Đơn giá trục`) requires 100% customer payment before cylinder procurement (`Gate 1` `print_tool_unpaid`).
* Physical `print_tool` rows are recorded in `/catalog` once physical engraving codes (`G4010806`) arrive; quote conversion never invents placeholder engraving codes. Tooling records never interact with warehouse stock ledgers (`TRUC-NNNNN`, circumference, and color-count fields were removed from the tool master by `v3-print-tool-real-fit-2026-11-05`).

---

## 4. Pouch specification matrix (synced with `product.ts` & `schema.ts`)

| Pouch Style (`pouch_style`) | Seal Type (`seal_type`) | Closure (`closure`) | Features (`features`) | Handle (`handle_type`) |
| :--- | :--- | :--- | :--- | :--- |
| `stand_up_pouch` | `none`, `back_center`, `back_offset` | `open`, `zipper`, `zipper_slider`, `spout` | `tear_notch`, `hang_hole`, `tag` | `none`, `fit_handle` |
| `three_side_seal` | `none` | `open`, `zipper` | `tear_notch`, `hang_hole`, `tag` | `none` |
| `side_gusset` | `back_center`, `back_offset` | `open`, `spout` | `tear_notch`, `tag` | `none`, `fit_handle` |
| `flat_bottom_pouch` | `none` | `open`, `zipper`, `zipper_slider` | `tear_notch`, `tag` | `none`, `fit_handle` |
| `quad_seal` | `none` | `open`, `spout` | `tear_notch`, `tag` | `none`, `fit_handle` *(requires `side_gusset_mm`)* |
| `pillow_bag` | `back_center`, `back_offset` | `open`, `adhesive_tape` | `tear_notch`, `fold_over_header` *(single film only)*, `tag` | `none` |
| `t_shirt_bag` | `none` | `open` | `none` | `none` *(carrier handles integrated)* |
| `die_cut_handle` | `none` | `open` | `fold_over_header` | `none` *(single film `kg` carrier bag)* |

* `laminated_roll` carries `pouch_style = null`, `web_width_mm`, `finished_width_mm`, and `cut_pitch_mm = null`; derived `lanes = Math.floor(web_width_mm / finished_width_mm) >= 1`.
* `cut_pitch_mm` (`Bước cắt (mm)`): Bag cut repeat length along the web used for theoretical bag yield on pouches (`supply.md §4.2`).

---

## 5. Refusal cases summary

| HTTP Code | Error Key | Refusal Condition |
| :--- | :--- | :--- |
| `409` | `duplicate_name` | Name clashes with existing row after folding case and spacing. |
| `400` | `invalid_partner_role` | Attempting to create a partner with zero roles. |
| `400` | `invalid_customer_product` | Custom product missing `customer_id` (new) or assigned to wrong role/bulk product. |
| `403` | `no_permission_postpaid` | Non-Director attempting to assign `postpaid` mode to customer. |
| `400` | `product_not_saleable` | Manufactured product lacks an active BOM (`missing_bom` retired alias). |
| `400` | `invalid_tool_code` | Cylinder code contains characters outside `[A-Z0-9_-]`. |
