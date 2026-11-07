# Catalog

Owns the master records the rest of the app points at. [src/modules/AGENTS.md §2](../../src/modules/AGENTS.md#2-module-shape) gives the
module its scope. This file owns the shape and lifecycle of each master record as it lands. The product spec is the exception:
[`supply.md §2`](supply.md#2-product-spec-and-bom) owns it, and this file owns only the screen that edits it. Who may perform
an action is owned by [roles.md §2](roles.md#2-matrix); a code is owned by
[glossary.md §15](glossary.md#15-codes-and-change-log).

## 0. Name fields

A name is stored as the operator typed it, with the ends trimmed and every run of inner spaces collapsed to
one. Case is kept as typed (preserving acronyms like `PE`, `HDPE`, `OPP`, `PA`, `MPET`, `TNHH`, `CP`, as well as mixed-case names like `NGCS`, `PET K560 12mic`, `Ds Cosmetic`); no field is forcibly converted to Title Case or UPPERCASE.

Two rows of the same master may not share a name once case and spacing are ignored. The app stores a folded
key beside every name, and a save whose key already exists is refused with 409 `duplicate_name`. A save that
keeps the row's own name is not a duplicate. A print tool's product name is exempt, because two sets can print
the same product. An employee name is exempt too, because the phone is what makes an employee unique.

## 1. Partner master

One row per party. A party holds the `customer` role, the `supplier` role, or both, so one row carries one
code and serves both directions. Identity is stored once; the role fields are stored per role and never
shared.

| Field | Rule |
| :--- | :--- |
| code | `DT` and five digits, from [glossary.md §15](glossary.md#15-codes-and-change-log). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. Acts as the internal short-name across UI layouts. |
| full name | Optional `full_name`, trimmed, at most 200 characters. An empty value is valid and is stored as no value. Used for formal document exports, contracts, and e-invoices. Fallback to name. |
| tax code | Optional `tax_code`, trimmed and stored once on the partner. An empty value is valid and is stored as no value. v3 validates no format. |
| role | One or both of `customer` and `supplier`. A partner holds at least one. |
| customer payment mode | `prepaid` or `postpaid`, stored on the customer role (default `prepaid`). Only the Director may change a customer's payment mode between `prepaid` and `postpaid` in either direction ([money.md §1.2](money.md#12-payment-mode-and-the-two-prepaid-gates)). |
| assigned salesperson | Optional. Stored on the customer role. The employee who owns the account. A sales order belongs to the salesperson assigned to its customer when the order is read, so reassigning the customer moves its open orders to the successor. |
| supplier kind | `material` or `silk`, stored on the supplier role and required for it. [glossary.md §11](glossary.md#11-parties) owns the values. |
| supplier payment mode | `prepaid` or `postpaid`, stored on the supplier role. A `silk` supplier is always `postpaid`. [money.md §2](money.md#2-supplier-payables) owns the payable. |
| status | `active` or `inactive`. Stored once on the partner. A new partner is `active`. |

A partner may hold one role (`customer` or `supplier`) or both roles. Only the Director holds both role permissions and may create or edit a both-role partner directly in a single request.

The two payment modes (`customer_payment_mode` and `supplier_payment_mode`) are independent of each other, and receivables and payables never net. Only the Director may change a customer's payment mode (`prepaid` ↔ `postpaid`). The only `silk` supplier is cơ sở in Thanh Tùng ([glossary.md §11](glossary.md#11-parties)).

1. **Create.** Validate the fields, then check that the actor holds the action for every role in the
   request. A request that carries a role the actor may not create is refused whole. Allocate the `DT` code,
   then store the row. The allocation is the last step before the write, as
   [glossary.md §15](glossary.md#15-codes-and-change-log) requires.
2. **Default modes.** A new customer role defaults to `prepaid` unless the Director sets `postpaid`. A `silk` supplier role is stored `postpaid`, and a save that asks for `prepaid` on it is refused.
3. **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
   the value after, as [glossary.md §15](glossary.md#15-codes-and-change-log) requires. A save that changes nothing
   writes no row.
4. **Authority follows the role.** A change to a customer-owned field, or the addition or removal of the
   customer role, needs the customer action. A change to a supplier-owned field, or the addition or removal
   of the supplier role, needs the supplier action. Changing `customer_payment_mode` requires the Director. The name and the `tax_code` are shared identity. A save
   needs the action for at least one role the partner holds.
5. **Refused whole.** A save that touches any field the actor may not change stores nothing: no field is
   written and the change log stays empty. The route answers 403.
6. **Deactivate.** Deactivation sets the status to `inactive` and writes one change-log row on the status
   field. The row is never deleted and leaves the active list. [roles.md §2](roles.md#2-matrix) owns who may
   deactivate it.

The screen renders a role's fields only while that role is ticked. An unticked role has no control on the
form, so a value left from a previously ticked role is never submitted; the roles alone decide which fields
the save writes.

The partner master holds no money. Order payments and advances live in [money.md §1.1](money.md#11-order-payment-and-references-payment-entry-shape); the print tool is
[glossary.md §1](glossary.md#1-core-entities). The material master stays a separate record, because an item
a purchase line buys is not a party.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Create a partner with no role | refused with 400 `no_role`, and no `DT` code is spent |
| Save a `full_name` longer than 200 characters | refused with 400 `invalid_full_name` |
| Create a customer-only partner as the accountant | refused with 403 `no_permission`, and no code is spent |
| Create a supplier-only partner as Sales | refused with 403 `no_permission`, and no code is spent |
| Create a partner whose request carries both roles as the accountant or Sales | refused with 403 `no_permission`, and no `DT` code is spent |
| Save a customer-owned field as the accountant | refused whole with 403; nothing is stored and no change-log row is written |
| Save a supplier-owned field as Sales | refused whole with 403; nothing is stored and no change-log row is written |
| Store a `silk` supplier role on `prepaid` | refused with 400 `supplier_silk_needs_postpaid` |
| Save a partner whose name matches another partner once case and spacing are ignored | refused with 409 `duplicate_name`, nothing is stored, and no change-log row is written |
| Deactivate a partner as any role but the Director | refused with 403 `no_permission` |

## 2. Material master

One row per purchasable input. The row carries the `NVL` code and the material's name. Its id is the
inventory item that [supply.md §5.2](supply.md#52-shape) requires on every material line, so a purchase line
stores the row's id and can move stock.

| Field | Rule |
| :--- | :--- |
| code | `NVL` and five digits, from [glossary.md §15](glossary.md#15-codes-and-change-log). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. |
| group | Optional `material_group` (Nhóm). One of the five codes in [glossary.md §24](glossary.md#24-material-groups-and-units): `film`, `chemical`, `accessory`, `packaging`, `scrap`. An empty value is valid and is stored as no value. Process loss (waste) is never a group: waste is computed on the production run and enters no stock ([supply.md §8.8](supply.md#88-waste-and-scrap), [glossary.md §14](glossary.md#14-stock-movement-kinds)). |
| spec | Optional `material_spec` (Quy cách). Free-text spec in Vietnamese business wording, trimmed, at most 200 characters like the name. Technical codes stay in the name and never in the spec. An empty value is valid and is stored as no value. |
| unit | Optional `material_unit` (Đơn vị). One of the four codes in [glossary.md §24](glossary.md#24-material-groups-and-units): `meter`, `kg`, `piece`, `roll`. An empty value is valid and is stored as no value. A material unit is descriptive only; [glossary.md §3](glossary.md#3-product-groups-units-routes) owns the product group units. |
| status | `active` or `inactive`. Stored once on the material. A new material is `active`. |

- **Create.** Validate the fields, allocate the `NVL` code, then store the row. The allocation is the last
  step before the write, as [glossary.md §15](glossary.md#15-codes-and-change-log) requires. A save whose `material_group`
  is outside the five codes is refused with 400 `invalid_material_group`; a `material_spec` longer than
  200 characters with 400 `invalid_material_spec`; a `material_unit` outside the four codes with 400
  `invalid_material_unit`. Nothing is stored and no code is spent.
- **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
  the value after, as [glossary.md §15](glossary.md#15-codes-and-change-log) requires. A save that changes nothing writes
  no row. The logged field names are name, group, spec, and unit.
- **Who enters.** The Director and the accountant create or edit a material
  ([roles.md §2](roles.md#2-matrix) row 66); this section changes no actor.
- **Backfill.** The 78 carried rows gain their group and unit from the v2 dump by kind:
  printed and plain film to `film`, glue and solvent to `chemical`, spout to `accessory`,
  box and tape to `packaging`, scrap to `scrap` including NVL-00078; units `m` to `meter`,
  `kg` to `kg`, `piece` to `piece`. The spec stays empty on every carried row. The fill runs
  as a migration and writes no change-log rows, like every carried batch before it.

1. **Deactivate.** Deactivation sets the status to `inactive` and writes one change-log row on the status
   field. The row is never deleted and leaves the active list. Documents that already reference the material
   keep it. Only the Director sets a row `inactive`.

The material master holds no price and no opening balance. It is the item a purchase order buys, not a
stock balance; [supply.md §6](supply.md#6-inventory) owns the ledger.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Save a material whose name matches another material once case and spacing are ignored | refused with 409 `duplicate_name`, nothing is stored, and no change-log row is written |
| Save a material whose group is outside the five `material_group` codes | refused with 400 `invalid_material_group`, nothing is stored, and no `NVL` code is spent |
| Save a material whose spec is longer than 200 characters | refused with 400 `invalid_material_spec`, nothing is stored, and no `NVL` code is spent |
| Save a material whose unit is outside the four `material_unit` codes | refused with 400 `invalid_material_unit`, nothing is stored, and no `NVL` code is spent |
| Deactivate a material as any role but the Director | refused with 403 `no_permission` |

## 3. Product screen

The `catalog` screen is the only place a product is created or edited. The fields it edits are owned by
[supply.md §2](supply.md#2-product-spec-and-bom); the style, dimension, and closure matrices are owned by
[catalog.md §6](catalog.md#6-pouch-spec-matrix),
[§7](catalog.md#7-required-dimensions), and
[§8](catalog.md#8-matrix--style-by-closure). This section owns the screen only.

1. **List.** The screen shows a fitted table conforming to the UI baseline ([src/modules/AGENTS.md §5](../../src/modules/AGENTS.md#5-ui-baseline-policy-partner-baseline)). Each product row shows its STT, name, product group, and the derived `lanes` and accessory steps. The `SP` code is kept as a data attribute on the row and shown inside the drawer. Neither is a control.
2. **Create.** A "+ Thêm sản phẩm" button on the toolbar opens a creation drawer. The form sends the spec fields. The service validates them, allocates the `SP` code, and stores the row. A create the model refuses writes no row, leaves the list unchanged, and spends no code.
3. **Detail and Edit.** Clicking a product row opens a side drawer displaying its full technical specifications, system code, and its BOM versions. Editing technical specs is performed within the drawer. A changed field writes one change-log row per [glossary.md §15](glossary.md#15-codes-and-change-log). A save that changes nothing writes no row.
4. **Derived.** The row shows the `lanes` and accessory steps that
   [supply.md §2](supply.md#2-product-spec-and-bom) derives. The form has no `lanes`, `has_spout`, or `has_tag`
   control. A save that carries those fields ignores them.
5. **Refusal.** A save the model refuses stores nothing and the screen shows the refusal code, as the partner
   screen does ([§1](#1-partner-master)). The list does not gain a row.
6. **Price.** A save that carries or changes a selling price while the actor holds no price action is refused whole with 403 `no_permission`, matching every other entity. The price action stays with [roles.md §2](roles.md#2-matrix) (Director and Accountant).
7. **Access.** [roles.md §3](roles.md#3-screen-access) owns who opens the screen. A role without it sees the
   refusal page.
8. **Deactivate.** Deactivation sets the status to `inactive` and writes one change-log row on the status
   field. The row is never deleted and leaves the active list. Documents that already reference the product
   keep it. Only the Director sets a row `inactive`.
9. **Incomplete carry.** A product carried from the legacy export opens with an empty pouch style, an empty
   dimension, or an empty thickness, and the drawer shows those fields empty. A save carries the full spec, so
   the model refuses one that leaves a required field empty with `pouch_style_required`, `missing_dimension`,
   `bottom_gusset_required`, or `side_gusset_required`, and the stored row keeps what it had. The screen adds
   no second path.
10. **Draft price.** A draft line without a unit price is priced through the sales screen. The Director, the
    workshop manager, or the accountant enters the requested price
    ([roles.md §2](roles.md#2-matrix)). `tui_ngcs` is a stocked product group with a published company price list (`selling_price` on the product master): Sales may adjust the unit price of a `tui_ngcs` line on its own draft at or above the product's catalog `selling_price`, but never below `selling_price` (refused with 400 `invalid_unit_price`).

Must reject:

| Attempt | Result |
| :--- | :--- |
| Save a product whose name matches another product once case and spacing are ignored | refused with 409 `duplicate_name`, nothing is stored, and no change-log row is written |
| Deactivate a product as any role but the Director | refused with 403 `no_permission` |

## 4. Product BOM screen

The `catalog` screen is the only place a BOM is saved. [supply.md §2](supply.md#2-product-spec-and-bom) owns
the BOM structure and the derived unit; this section owns the screen only.

1. **Drawer BOM Panel.** Inside the product detail drawer, the BOM panel shows the product's current BOM lines. Each line shows the `material` code and name, the quantity per unit, and the unit derived from the product group. No line carries a typed unit.
2. **Edit BOM.** Saving updates the product's current BOM lines directly and records changes in `change_log` (without spawning immutable `version 1, 2, 3...` rows or refusing edits with `bom_version_locked`). Confirmed orders and work orders snapshot the BOM lines when created.
3. **Link.** A line chooses a `material` row from the list. There is no material-name field and no second item
   table, because the row a purchase line buys is the same row.
4. **Refusal.** A save the model refuses stores nothing and shows the code as [§3](#3-product-screen) step 5.

## 5. Print tool master

One row per cylinder set. A set belongs to one customer and prints one product. The row is a `print_tool`, and it is always a `cylinder` for `rotogravure`.
The charge for a set is not stored here; [money.md §1.1](money.md#11-order-payment-and-references-payment-entry-shape) owns it on the sales order.
An offset `plate` is a fee on the first order of a design. [money.md §1.2](money.md#12-payment-mode-and-the-two-prepaid-gates)
owns that fee on the sales order when `sales` exists. The fee is not a row here and it has no location.

[roles.md §3](roles.md#3-screen-access) opens the `catalog` screen to the `director`, the `workshop_manager`,
and the `accountant`. This master adds no action. Those three may create a row and edit its fields. A save
from any other role is refused whole.

| Field | Rule |
| :--- | :--- |
| code | The physical engraving code on the set (such as `G4010806` or `G401-0806`), entered by hand. Letters, digits, hyphens (`-`), and underscores (`_`), at most 32 characters, stored in uppercase. Required, unique across cylinders regardless of case. Editable by Director, Workshop manager, or Accountant if mistyped (logged in `change_log`). |
| product | The product name the set prints, carried from the v1 export. Required. Trimmed, not empty, at most 200 characters. |
| customer | The partner that holds the customer role. Required when a set is created. A carried set may stay blank until the operator fills it. |
| location | Required. One of the five codes in [glossary.md §12](glossary.md#12-locations): `vanphat`, `trang_tin`, `kien_tam`, `tue_nhi`, `at_customer`. |

**Carried cylinders.** The legacy import reads the v1 export: the engraving code, the product name and the location. The customer stays blank because the v1 rows carry no customer link, and the operator fills it later.
A row whose engraving code is missing, blank, duplicated, longer than 32 characters, or carries a character outside `[A-Za-z0-9_-]` stops that row from importing.

1. **Create.** Validate the code, the product name, the customer and the location. Store the code in uppercase after checking it against every stored code regardless of case, then store the row. No code is allocated.
2. **Edit.** Every changed field (including `code`, `product`, `customer`, and `location`) writes one change-log row with the actor, the field, the value before, and the value after, as [glossary.md §15](glossary.md#15-codes-and-change-log) requires. A save that changes nothing writes no row. A move is an edit of the location: the new value replaces the last one, and the row keeps no other place.
3. **No stock document.** A cylinder never writes a `receipt`, a `delivery`, or a `stock_ledger_entry`.
4. **No plate.** The screen has no plate control, and the row has no kind field.
5. **No price.** The set carries no price and no paid flag; the charge lives on the sales order.
6. **Refusal.** A save the model refuses stores nothing.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Save a cylinder with an empty code | refused with 400 `invalid_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a cylinder with a code outside `[A-Za-z0-9_-]` or longer than 32 characters | refused with 400 `invalid_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a cylinder with a code already in use, regardless of case | refused with 400 `duplicate_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a cylinder with no product name | refused with 400 `invalid_print_tool_product`. Nothing is stored and no change-log row is written |
| Create a cylinder with no customer | refused with 400 `invalid_print_tool_customer`. Nothing is stored and no change-log row is written |
| Save a location outside the five codes in [glossary.md §12](glossary.md#12-locations) | refused with 400 `invalid_print_tool_location`. Nothing is stored and no change-log row is written |
| Post a `receipt`, a `delivery`, or a `stock_ledger_entry` for a `print_tool` | refused with 400 `print_tool_not_stock`. No stock row is written and the last location stays |
| Save a print tool as Sales, the warehouse, or a technician | refused whole with 403 `no_permission`. Nothing is stored and no change-log row is written |
| Save a row that carries a `plate` | refused with 400 `print_tool_is_cylinder`. No row is written |

## 6. Pouch spec matrix

Dimensions, in order of decision:

1. `product_group` — what is being sold (`laminated_pouch`, `laminated_roll`, `single_film_pouch`, `tui_ngcs`)
2. `pouch_style` — the physical construction (`stand_up_pouch`, `three_side_seal`, `side_gusset`, `flat_bottom_pouch`, `quad_seal`, `pillow_bag`, `t_shirt_bag`, `die_cut_handle`); empty for `laminated_roll`
3. `seal_type` — where the longitudinal seal sits (`back_center`, `back_offset`, `none`)
4. `closure` — what closes or fits the mouth (`open`, `zipper`, `zipper_slider`, `adhesive_tape`, `spout`)
5. `features` — extras that are not construction (`tear_notch`, `hang_hole`, `fold_over_header`, `tag`)

Only `product_group` and `pouch_style` (except for rolls) are mandatory. The rest are optional.

### 6.1 Matrix — group by style

| Style | `laminated_pouch` | `laminated_roll` | `single_film_pouch` | `tui_ngcs` |
| :--- | :---: | :---: | :---: | :---: |
| `stand_up_pouch` | yes | — | — | **yes, fixed** |
| `three_side_seal` | yes | — | — | — |
| `side_gusset` | yes | — | — | — |
| `flat_bottom_pouch` | yes | — | — | — |
| `quad_seal` | yes | — | — | — |
| `pillow_bag` | yes | — | — | — |
| `t_shirt_bag` | — | — | yes | — |
| `die_cut_handle` | — | — | yes | — |

### 6.2 Required dimensions

Every pouch style needs **length, width, and thickness (`thickness_mic` in µm)**. Two dimensions (in mm) are added only where a gusset exists:

- **bottom gusset (`bottom_gusset_mm`)**: `stand_up_pouch`, `flat_bottom_pouch`
- **side gusset (`side_gusset_mm`)**: `side_gusset`, `flat_bottom_pouch`, `quad_seal`

### 6.3 Matrix — style by closure

| Style | `open` | `zipper` | `zipper_slider` | `adhesive_tape` | `spout` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `stand_up_pouch` | yes | yes | yes | — | yes |
| `three_side_seal` | yes | yes | — | — | — |
| `side_gusset` | yes | yes | — | yes | — |
| `flat_bottom_pouch` | yes | yes | yes | — | yes |
| `quad_seal` | yes | yes | — | — | — |
| `pillow_bag` | yes | — | — | — | — |
| `t_shirt_bag` | yes | — | — | — | — |
| `die_cut_handle` | yes | — | — | — | — |

`tui_ngcs` is fixed to `stand_up_pouch` + `spout` + `silk_screen`, in three sizes (`large`, `medium`, `small`) and the eight catalogue colours ([glossary.md §3](glossary.md#3-product-groups-units-routes)), and never carries a `tag`. `single_film_pouch` never carries a `tag`.
