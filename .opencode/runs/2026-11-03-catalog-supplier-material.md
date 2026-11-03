# Catalog: supplier master and material master

Date: 2026-11-03

Scope: two master records in the existing `catalog` module, one migration, docs, one browser spec. No
production write, no deploy, no push.

## What landed

- `supplier` holds the `NCC` code, a name, one kind (`material` or `silk`), and one term (`immediate` or
  `credit`). The database checks both enums and refuses a `silk` supplier on `immediate`.
- `material` holds the `NVL` code and a name. Its id is the inventory item a purchase line links; no second
  item table exists. Decision row `v3-material-is-inventory-item-2026-11-03`.
- Both use `allocateCode` from `platform`, allocated immediately before the write.
- Both check the catalog screen and the `create_or_edit_supplier_or_material` action. The Director can open
  the screen and is refused with 403 on the action.
- An edit writes one change-log row per changed field; a create writes none.

## Field sources

| Field | Source |
| :--- | :--- |
| supplier code | glossary section 15, `NCC`; platform section 1 |
| supplier kind | glossary section 11; decision `v3-supplier-kinds-2026-11-02` |
| supplier term | money section 2; glossary section 11 |
| silk is always credit | glossary section 11; roles section 4 |
| supplier name | master-record identity, same shape as the customer master; no field rule exists beyond 1 to 200 characters |
| material code | glossary section 15, `NVL`; platform section 1 |
| material name | master-record identity, same shape as the customer master; no field rule exists beyond 1 to 200 characters |
| material item link | supply section 5.2; decision `v3-material-is-inventory-item-2026-11-03` |

I did not add a supplier status, a supplier tax code, a material unit, a material stock group, a price, or an
opening balance. The customer master did not carry `tax_code` either, and the docs do not make the other
fields part of this master.

## Evidence, run by the writer

`pnpm check`: 13/13 pass, matrix `51 actions x 6 roles, 6 screens`, glossary `268 identifiers, 248 glossary
terms, 28 allowlisted`, 158 decision records valid.

`pnpm test:e2e`: 4 passed. The new spec printed:

```
supplier create: 201 NCC-00004 material/immediate
material create: 201 NVL-00004 item 580d8139-8c2c-4f7f-9785-5b50f4884fde
supplier edit: 200 Nguyễn Thị Lan ... field name ... before -> after
material edit: 200 Nguyễn Thị Lan ... field name ... before -> after
supplier refusals: kind 400 invalid_supplier_kind, term 400 invalid_supplier_term, silk 400 supplier_silk_needs_credit
page strip: invalid_supplier_kind
director: supplier 403 no_permission, material 403 no_permission
```

The codes read `NCC-00004` and `NVL-00004` because the local D1 already held prior runs. A fresh series starts
at `NCC-00001` and `NVL-00001`, which the acceptance row states.

Database constraint probe against `drizzle/0004_sticky_phil_sheldon.sql` in memory:

```
ALLOWED valid material immediate
REFUSED bad kind cylinder: CHECK constraint failed: supplier_kind_allowed
REFUSED bad term net30: CHECK constraint failed: supplier_term_allowed
REFUSED silk immediate: CHECK constraint failed: supplier_silk_credit
ALLOWED silk credit
supplier rows stored: 2
```

The customer master spec still passes after the service helpers moved to `service/session.ts`.

## Debt accepted for now

- Six field and button labels have a dash label and join backlog `P2`: `supplier_name`, `supplier_kind`,
  `supplier_term`, `create_supplier`, `material_name`, `create_material`.
- The material master carries no unit. Supply section 5.2 puts the unit on the purchase line, so this change
  does not choose one.

## Not verified

- Production was not touched and no remote migration was applied.
- The material link is proven as the row id exposed to the view and returned by the API. The purchase module
  that stores `material_id` does not exist yet, so the consuming line is not exercised.
