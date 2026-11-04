# C3 phase 1: product master, spec and refusals

Date: 2026-11-04

Scope: one migration, the `catalog` product model, service, API routes and tests, plus the docs and
acceptance rows. No production write, no deploy, no push. BOM, the order-line spec snapshot, and the
catalog screen are not built.

## What landed

- `drizzle/0007_product_master.sql` creates `product`. It holds the spec fields named in supply.md
  section 2 plus `length_mm`, `width_mm`, `thickness_mm`, `bottom_gusset_mm`, and `side_gusset_mm` from
  pouch-matrix.md section 7.
- `lanes`, `has_spout`, and `has_tag` are not columns. `lanes` is returned derived from the two widths,
  and `accessorySteps` is returned derived from closure, handle type, and the tag feature.
- `SP-#####` is issued by `allocateCode` with `{ kind: "master", prefix: "SP" }`, immediately before the
  insert. There is no second counter.
- `create_or_edit_product_spec_or_bom` gates the create before any parse, duplicate check, or code
  allocation. `set_product_selling_price` gates the price write. A workshop manager who sends a price with
  a spec change stores the spec and not the price, and the response carries `priceRefused`.
- A partial unique index keeps one `tui_ngcs` row per `product_group`, `size_class`, and `colour`.
- An edit writes one `change_log` row per changed field through `recordChange`; a create writes none.

Routes added to `catalog.manifest` and `api/index.ts`: `GET /api/catalog/products`,
`POST /api/catalog/products`, `PATCH /api/catalog/products/:id`, and
`GET /api/catalog/products/:id/history`.

## Field sources

| Field | Source |
| :--- | :--- |
| product group, print type, pouch style, seal, closure, features, handle, cut pitch, both widths | supply.md section 2 |
| length, width, thickness, bottom gusset, side gusset | pouch-matrix.md section 7 |
| size class and colour, `tui_ngcs` only | supply.md section 2; colour codes from the v2 to v3 migration map |
| selling price | roles.md section 2 action `set_product_selling_price`; decision `v3-price-on-product-snapshot-on-line-2026-11-03` |
| code | glossary.md section 15, `SP`; platform.md section 1 |

## Decision rows added

- `v3-product-spec-no-material-structure-2026-11-04`
- `v3-product-colour-values-2026-11-04`
- `v3-product-master-build-2026-11-04`

## Acceptance rows added

- 49a: product create.
- 50: `tui_ngcs` without a spout.
- 51: `quad_seal` without a side gusset.
- 52: `laminated_roll` carrying a `pouch_style`.
- 53: typed `lanes` that disagrees with the two widths.
- 54: duplicate stocked product.
- 55: `has_spout`, `has_tag`, and `lanes` sent by a client.
- 56: workshop manager price authority.

## Evidence run by the writer

`pnpm exec tsc --noEmit`: exit 0.

`pnpm exec vitest run src/modules/catalog/model/product.test.ts`: 26 passed.

`node scripts/check-glossary.mjs`: `glossary coverage ok: 294 identifiers, 266 glossary terms, 36 allowlisted`.

`qsv validate docs/decisions.tsv docs/decisions.schema.json`: exit 0. `qsv dedup` count: `0`.

Migration and constraint probe in memory with `node:sqlite`, applying `drizzle/0007_product_master.sql`:

```
migration applied
first insert ok
duplicate refused: UNIQUE constraint failed: product.product_group, product.size_class, product.colour
roll insert ok
roll with style refused: CHECK constraint failed: product_pouch_style_shape
```

## Not verified

- The API routes were not driven over HTTP and the catalog screen was not opened; no dev server or browser
  suite ran in this change.
- Production D1 was not read or written, and no migration was applied to it.
- BOM, the order-line spec snapshot, and the catalog screen are out of scope and absent.
- The full suite and `pnpm check` belong to the reviewer.

## Follow-up, 2026-11-04

Two documented rules were still unenforced. `0008_product_fixed_group_rules.sql` rebuilds `product` with
three new CHECK constraints, and the model refuses the same cases before the write.

- A tag on `single_film_pouch` or `tui_ngcs` is refused with `tag_not_allowed`. A tag on `laminated_pouch`
  stays legal.
- A `tui_ngcs` product with a pouch style other than `stand_up_pouch` is refused with
  `tui_ngcs_style_fixed`.
- A `tui_ngcs` product whose print type is not `silk_screen` is refused with `tui_ngcs_print_fixed`.

Acceptance rows added: 57, 58, 59, 60.

`pnpm exec vitest run src/modules/catalog/model/product.test.ts`: 31 passed.

`node scripts/check-glossary.mjs`: `glossary coverage ok: 297 identifiers, 266 glossary terms, 39 allowlisted`.

In-memory probe applying `0007` then `0008`:

```
valid tui_ngcs: accepted
tui_ngcs with tag: refused: CHECK constraint failed: product_tag_scope
single_film with tag: refused: CHECK constraint failed: product_tag_scope
tui_ngcs three_side_seal: refused: CHECK constraint failed: product_tui_ngcs_style
tui_ngcs rotogravure: refused: CHECK constraint failed: product_tui_ngcs_print
laminated_pouch with tag: accepted
```

Not verified in the follow-up: the rebuilt table was not applied to a running local D1, and no API route was
driven over HTTP.

## Follow-up 2, 2026-11-04

Two operator rules were added. `0009_product_lanes_and_price.sql` rebuilds `product` with the new checks and
recreates the three indexes.

- A width pair whose ratio is not a whole number is refused with `lanes_not_whole`. The CHECK is
  `web_width_mm is null or finished_width_mm is null or web_width_mm % finished_width_mm = 0`, so a
  finished width larger than the web is refused too. `deriveLanes` now returns the fractional ratio for an
  invalid pair instead of null.
- A selling price of zero is refused with `invalid_selling_price`. The CHECK changed from `>= 0` to `> 0`,
  and the model minimum changed from 0 to 1.

Decision rows added: `v3-product-lanes-whole-only-2026-11-04`, `v3-product-price-never-zero-2026-11-04`.
Acceptance rows added: 61, 62.

`pnpm exec vitest run src/modules/catalog/model/product.test.ts`: 36 passed.

`node scripts/check-glossary.mjs`: `glossary coverage ok: 299 identifiers, 266 glossary terms, 41 allowlisted`.

`qsv validate` exit 0, `qsv dedup` count `0`.

In-memory probe applying `0007` to `0009`:

```
valid 700/350 no price: accepted
partial 700/300: refused: CHECK constraint failed: product_lanes_whole
finished larger 350/700: refused: CHECK constraint failed: product_lanes_whole
zero price: refused: CHECK constraint failed: product_selling_price
valid rows accepted: no price and price 1
```

Not verified in follow-up 2: `0009` was not applied to a running local D1, and no API route was driven over
HTTP.
