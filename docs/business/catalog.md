# Catalog

Owns the master records the rest of the app points at. [src/modules/AGENTS.md §2](../../src/modules/AGENTS.md#2-module-shape) gives the
module its scope. This file owns the shape and lifecycle of each master record as it lands. The product spec is the exception:
[`supply.md §2`](supply.md#2-product-spec-and-bom) owns it, and this file owns only the screen that edits it. Who may perform
an action is owned by [roles.md §2](roles.md#2-matrix); a code is owned by
[platform.md §1](platform.md#1-codes).

## 0. Name fields

A name is stored as the operator typed it, with the ends trimmed and every run of inner spaces collapsed to
one. Case is kept, so NGCS, PET K560 12mic, and Ds Cosmetic keep their spelling. A legal name is stored in
capitals, because it prints on invoices and contracts.

Two rows of the same master may not share a name once case and spacing are ignored. The app stores a folded
key beside every name, and a save whose key already exists is refused with 409 `duplicate_name`. A save that
keeps the row's own name is not a duplicate. A print tool's product name is exempt, because two sets can print
the same product. An employee name is exempt too, because the phone is what makes an employee unique.

A text field that has no rule of its own defaults to title case, one capital letter at the start of each word.

## 1. Partner master

One row per party. A party holds the `customer` role, the `supplier` role, or both, so one row carries one
code and serves both directions. Identity is stored once; the role fields are stored per role and never
shared.

| Field | Rule |
| :--- | :--- |
| code | `DT` and five digits, from [platform.md §1](platform.md#1-codes). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. Acts as the internal short-name across UI layouts. |
| full name | Optional `full_name`, trimmed, at most 200 characters. An empty value is valid and is stored as no value. Used for formal document exports, contracts, and e-invoices. Fallback to name. |
| tax code | Optional `tax_code`, trimmed and stored once on the partner. An empty value is valid and is stored as no value. v3 validates no format. |
| role | One or both of `customer` and `supplier`. A partner holds at least one. |
| customer payment mode | `prepaid` or `postpaid`, stored on the customer role. [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate) owns the default and the one-way move. |
| assigned salesperson | Optional. Stored on the customer role. The employee who owns the account. A sales order belongs to the salesperson assigned to its customer when the order is read, so reassigning the customer moves its open orders to the successor. |
| supplier kind | `material` or `silk`, stored on the supplier role and required for it. [glossary.md §11](glossary.md#11-parties) owns the values. |
| supplier payment mode | `prepaid` or `postpaid`, stored on the supplier role. A `silk` supplier is always `postpaid`. [money.md §2](money.md#2-supplier-payables) owns the payable. |
| status | `active` or `inactive`. Stored once on the partner. A new partner is `active`. |

A partner holds one role: a customer, or a supplier. The single exception is Tuệ Nhi, who buys
film from us and sells us silk; that one record holds both roles, and both
directions are postpaid. No single request creates both roles at once. A second role is added in
a later save, never in the creation request.

The two payment modes stay on their own roles, and receivables and payables never net. A partner that holds
both roles stores `postpaid` on both. A save that carries both roles and any other mode is refused. Adding
the second role therefore moves the first role to `postpaid`, and only an actor who holds the first role's
action may do that: the accountant adds the supplier role to a `postpaid` customer, and a `prepaid` customer
waits for the Director or Sales. The
partner screen treats the supplier role as `material`. It does not offer `silk`, because the only silk shop
is cơ sở in Thanh Tùng and that shop is already the one `silk` partner. [glossary.md §11](glossary.md#11-parties)
owns those values.

1. **Create.** Validate the fields, then check that the actor holds the action for every role in the
   request. A request that carries a role the actor may not create is refused whole. Allocate the `DT` code,
   then store the row. The allocation is the last step before the write, as
   [platform.md §1](platform.md#1-codes) requires.
2. **The customer role starts prepaid.** A new customer role is stored `prepaid`. A `silk` supplier role is
   stored `postpaid`, and a save that asks for `prepaid` on it is refused.
3. **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
   the value after, as [platform.md §2](platform.md#2-change-log) requires. A save that changes nothing
   writes no row.
4. **Authority follows the role.** A change to a customer-owned field, or the addition or removal of the
   customer role, needs the customer action. A change to a supplier-owned field, or the addition or removal
   of the supplier role, needs the supplier action. The name and the `tax_code` are shared identity. A save
   needs the action for at least one role the partner holds.
5. **Refused whole.** A save that touches any field the actor may not change stores nothing: no field is
   written and the change log stays empty. The route answers 403.
6. **One-way on the customer role.** A customer role that reached `postpaid` never moves back to `prepaid`;
   the save is refused and the stored mode does not change. The supplier role carries no one-way rule.
7. **Deactivate.** Deactivation sets the status to `inactive` and writes one change-log row on the status
   field. The row is never deleted and leaves the active list. [roles.md §2](roles.md#2-matrix) owns who may
   deactivate it.

The screen renders a role's fields only while that role is ticked. An unticked role has no control on the
form, so a value left from a previously ticked role is never submitted; the roles alone decide which fields
the save writes.

The partner master holds no money. The wallet is [money.md §1.1](money.md#11-one-wallet); the print tool is
[glossary.md §1](glossary.md#1-core-entities). The material master stays a separate record, because an item
a purchase line buys is not a party.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Create a partner with no role | refused with 400 `no_role`, and no `DT` code is spent |
| Save a `full_name` longer than 200 characters | refused with 400 `invalid_full_name` |
| Create a customer-only partner as the accountant | refused with 403 `no_permission`, and no code is spent |
| Create a supplier-only partner as Sales | refused with 403 `no_permission`, and no code is spent |
| Create a partner whose request carries both roles as the Director or the accountant | refused with 403 `no_permission`, and no `DT` code is spent |
| Save a customer-owned field as the accountant | refused whole with 403; nothing is stored and no change-log row is written |
| Save a supplier-owned field as Sales | refused whole with 403; nothing is stored and no change-log row is written |
| Store a `silk` supplier role on `prepaid` | refused with 400 `supplier_silk_needs_postpaid` |
| Save both roles with a mode other than `postpaid` | refused with 400 `both_roles_need_postpaid` |
| Move a `postpaid` customer role back to `prepaid` | refused with 409 `payment_mode_one_way`, and the stored mode stays `postpaid` |
| Save a partner whose name matches another partner once case and spacing are ignored | refused with 409 `duplicate_name`, nothing is stored, and no change-log row is written |
| Deactivate a partner as any role but the Director | refused with 403 `no_permission` |

## 2. Material master

One row per purchasable input. The row carries the `NVL` code and the material's name. Its id is the
inventory item that [supply.md §5.2](supply.md#52-shape) requires on every material line, so a purchase line
stores the row's id and can move stock.

| Field | Rule |
| :--- | :--- |
| code | `NVL` and five digits, from [platform.md §1](platform.md#1-codes). Never edited. |
| name | Required. Trimmed, not empty, at most 200 characters. |
| group | Optional `material_group` (Nhóm). One of the five codes in [glossary.md §24](glossary.md#24-material-groups-and-units): `film`, `chemical`, `accessory`, `packaging`, `scrap`. An empty value is valid and is stored as no value. Process loss (waste) is never a group: waste is computed on the production run and enters no stock ([supply.md §8.8](supply.md#88-waste-and-scrap), [glossary.md §14](glossary.md#14-stock-movement-kinds)). |
| spec | Optional `material_spec` (Quy cách). Free-text spec in Vietnamese business wording, trimmed, at most 200 characters like the name. Technical codes stay in the name and never in the spec. An empty value is valid and is stored as no value. |
| unit | Optional `material_unit` (Đơn vị). One of the four codes in [glossary.md §24](glossary.md#24-material-groups-and-units): `meter`, `kg`, `piece`, `roll`. An empty value is valid and is stored as no value. A material unit is descriptive only; [glossary.md §3](glossary.md#3-product-groups-units-routes) owns the product group units. |
| status | `active` or `inactive`. Stored once on the material. A new material is `active`. |

- **Create.** Validate the fields, allocate the `NVL` code, then store the row. The allocation is the last
  step before the write, as [platform.md §1](platform.md#1-codes) requires. A save whose `material_group`
  is outside the five codes is refused with 400 `invalid_material_group`; a `material_spec` longer than
  200 characters with 400 `invalid_material_spec`; a `material_unit` outside the four codes with 400
  `invalid_material_unit`. Nothing is stored and no code is spent.
- **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and
  the value after, as [platform.md §2](platform.md#2-change-log) requires. A save that changes nothing writes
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
[pouch-matrix.md §6](pouch-matrix.md#6-matrix-group-by-style),
[§7](pouch-matrix.md#7-required-dimensions), and
[§8](pouch-matrix.md#8-matrix--style-by-closure). This section owns the screen only.

1. **List.** The screen shows a fitted table conforming to the UI baseline ([src/modules/AGENTS.md §5](../../src/modules/AGENTS.md#5-ui-baseline-policy-partner-baseline)). Each product row shows its STT, name, product group, and the derived `lanes` and accessory steps. The `SP` code is kept as a data attribute on the row and shown inside the drawer. Neither is a control.
2. **Create.** A "+ Thêm sản phẩm" button on the toolbar opens a creation drawer. The form sends the spec fields. The service validates them, allocates the `SP` code, and stores the row. A create the model refuses writes no row, leaves the list unchanged, and spends no code.
3. **Detail and Edit.** Clicking a product row opens a side drawer displaying its full technical specifications, system code, and its BOM versions. Editing technical specs is performed within the drawer. A changed field writes one change-log row per [platform.md §2](platform.md#2-change-log). A save that changes nothing writes no row.
4. **Derived.** The row shows the `lanes` and accessory steps that
   [supply.md §2](supply.md#2-product-spec-and-bom) derives. The form has no `lanes`, `has_spout`, or `has_tag`
   control. A save that carries those fields ignores them.
5. **Refusal.** A save the model refuses stores nothing and the screen shows the refusal code, as the partner
   screen does ([§1](#1-partner-master)). The list does not gain a row.
6. **Price.** A save that carries a selling price while the actor holds no price action stores the spec and
   refuses only the price. The screen says the price was refused and prints no error code for it. The price
   action stays with [roles.md §2](roles.md#2-matrix).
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
    ([roles.md §2](roles.md#2-matrix)); Sales adjusts the selling price on its own draft but never below the
    `floor_price` of a `tui_ngcs` product.

The acceptance rows are 49a and 50 to 62 of [example-routes.md §7](example-routes.md#7-side-flow-acceptance).

Must reject:

| Attempt | Result |
| :--- | :--- |
| Save a product whose name matches another product once case and spacing are ignored | refused with 409 `duplicate_name`, nothing is stored, and no change-log row is written |
| Deactivate a product as any role but the Director | refused with 403 `no_permission` |

## 4. Product BOM screen

The `catalog` screen is the only place a BOM is saved. [supply.md §2](supply.md#2-product-spec-and-bom) owns
the version rule and the derived unit; this section owns the screen only.

1. **Drawer List.** Inside the product detail drawer, the BOM panel shows every saved version newest first, with its lines. A line shows the `material` code and name, the quantity, and the unit derived from the product group. No line carries a typed unit.
2. **Save a version.** The editor inside the drawer starts from the latest version's lines. Saving posts the whole line set as a new version; the earlier version stays in the list with exactly the lines it had.
3. **Link.** A line chooses a `material` row from the list. There is no material-name field and no second item
   table, because the row a purchase line buys is the same row.
4. **Stored version.** No control changes a version already saved. A request that targets one is refused with
   409 `bom_version_locked`, and the list does not change.
5. **Refusal.** A save the model refuses stores nothing and shows the code as [§3](#3-product-screen) step 5.

The BOM rows are 63a, 63b and 63c in [example-routes.md §7](example-routes.md#7-side-flow-acceptance); the
product rows stay 49a and 50 to 62.

## 5. Print tool master

One row per cylinder set. A set belongs to one customer and prints one product. The row is a `print_tool`, and it is always a `cylinder` for `rotogravure`.
The charge for a set is not stored here; [money.md §1.2](money.md#12-allocation) owns it on the sales order.
An offset `plate` is a fee on the first order of a design. [money.md §1.3](money.md#13-payment-mode-and-the-prepaid-gate)
owns that fee on the sales order when `sales` exists. The fee is not a row here and it has no location.

[roles.md §3](roles.md#3-screen-access) opens the `catalog` screen to the `director`, the `workshop_manager`,
and the `accountant`. This master adds no action. Those three may create a row and edit its fields. A save
from any other role is refused whole.

| Field | Rule |
| :--- | :--- |
| code | The physical engraving code on the set (such as `G4010806`), entered by hand. Only letters and digits, at most 32 characters, stored in uppercase. Required, unique across cylinders regardless of case. Carried sets keep the code from the v1 export. Never edited. |
| product | The product name the set prints, carried from the v1 export. Required. Trimmed, not empty, at most 200 characters. |
| customer | The partner that holds the customer role. Required when a set is created. A carried set may stay blank until the operator fills it. |
| location | Required. One of the five codes in [glossary.md §12](glossary.md#12-locations): `vanphat`, `trang_tin`, `kien_tam`, `tue_nhi`, `at_customer`. |

**Carried cylinders.** The legacy import reads the v1 export: the engraving code, the product name and the location. The customer stays blank because the v1 rows carry no customer link, and the operator fills it later.
A row whose engraving code is missing, blank, duplicated, longer than 32 characters, or carries a character outside letters and digits stops that row from importing.

1. **Create.** Validate the code, the product name, the customer and the location. Store the code in uppercase after checking it against every stored code regardless of case, then store the row. No code is allocated.
2. **Edit.** Every changed field writes one change-log row with the actor, the field, the value before, and the value after, as [platform.md §2](platform.md#2-change-log) requires. A save that changes nothing writes no row. A move is an edit of the location: the new value replaces the last one, and the row keeps no other place. The product name, the customer and the location may change; a carried row gains its customer here. The cylinder code cannot be changed: a request that carries a code is refused with `invalid_print_tool_code`.
3. **No stock document.** A cylinder never writes a `receipt`, a `delivery`, or a `stock_ledger_entry`.
4. **No plate.** The screen has no plate control, and the row has no kind field.
5. **No price.** The set carries no price and no paid flag; the charge lives on the sales order.
6. **Refusal.** A save the model refuses stores nothing.

Must reject:

| Attempt | Result |
| :--- | :--- |
| Save a cylinder with an empty code | refused with 400 `invalid_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a cylinder with a code outside letters and digits or longer than 32 characters | refused with 400 `invalid_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a cylinder with a code already in use, regardless of case | refused with 400 `duplicate_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a cylinder with no product name | refused with 400 `invalid_print_tool_product`. Nothing is stored and no change-log row is written |
| Create a cylinder with no customer | refused with 400 `invalid_print_tool_customer`. Nothing is stored and no change-log row is written |
| Change the code of a stored cylinder | refused with 400 `invalid_print_tool_code`. Nothing is stored and no change-log row is written |
| Save a location outside the five codes in [glossary.md §12](glossary.md#12-locations) | refused with 400 `invalid_print_tool_location`. Nothing is stored and no change-log row is written |
| Post a `receipt`, a `delivery`, or a `stock_ledger_entry` for a `print_tool` | refused with 400 `print_tool_not_stock`. No stock row is written and the last location stays |
| Save a print tool as Sales, the warehouse, or a technician | refused whole with 403 `no_permission`. Nothing is stored and no change-log row is written |
| Save a row that carries a `plate` | refused with 400 `print_tool_is_cylinder`. No row is written |
