# C3 phase 2, product master on the catalog screen

Date: 2026-11-04
Command: `VERIFY_BASE_URL=http://localhost:5173 pnpm exec playwright test tests/e2e/product-master.spec.ts --reporter=list`
Database: the same local dev D1 file across both runs. The dev seed deletes only `product` rows. `code_allocation` and `change_log` stay append-only, because both refuse a delete by trigger.

## Run 1

```
49a product create: 201 SP-00001 lanes 2 accessories fit_spout
49a actual code SP-00001; the SP series starts at SP-00001 on a fresh database, this run continued the append-only series
50: refused 400 tui_ngcs_needs_spout
51: refused 400 side_gusset_required
52: refused 400 laminated_roll_has_no_pouch_style
53: no honest form sends lanes; injected lanes 3 into a signed-in POST and got 400 lanes_mismatch, list unchanged
53: the same injected save with lanes 2 stored SP-00002 with derived lanes 2
54: refused 409 duplicate_stock_product
57: refused 400 tag_not_allowed
58: refused 400 tag_not_allowed
59: refused 400 tui_ngcs_style_fixed
60: refused 400 tui_ngcs_print_fixed
61: refused 400 lanes_not_whole
62: refused 400 invalid_selling_price
one product per group: laminated_pouch: 201 SP-00003 lanes 2 accessories -
one product per group: laminated_roll: 201 SP-00004 lanes 2 accessories -
one product per group: single_film_pouch: 201 SP-00005 lanes - accessories -
code check: every refusal spent no SP code; the next three creates are consecutive
55: no honest form sends has_spout, has_tag, or lanes; injected all three into a signed-in PATCH, got 200 changed 0, none stored, accessory steps stay fit_spout
56: spec change stored as Túi NGCS đỏ lớn 1793760628250 sửa, priceRefused true, stored price null, the screen states the price was refused without an error code
1 passed (19.5s)
```

## Run 2, same database

```
49a product create: 201 SP-00006 lanes 2 accessories fit_spout
49a actual code SP-00006; the SP series starts at SP-00001 on a fresh database, this run continued the append-only series
50: refused 400 tui_ngcs_needs_spout
51: refused 400 side_gusset_required
52: refused 400 laminated_roll_has_no_pouch_style
53: no honest form sends lanes; injected lanes 3 into a signed-in POST and got 400 lanes_mismatch, list unchanged
53: the same injected save with lanes 2 stored SP-00007 with derived lanes 2
54: refused 409 duplicate_stock_product
57: refused 400 tag_not_allowed
58: refused 400 tag_not_allowed
59: refused 400 tui_ngcs_style_fixed
60: refused 400 tui_ngcs_print_fixed
61: refused 400 lanes_not_whole
62: refused 400 invalid_selling_price
one product per group: laminated_pouch: 201 SP-00008 lanes 2 accessories -
one product per group: laminated_roll: 201 SP-00009 lanes 2 accessories -
one product per group: single_film_pouch: 201 SP-00010 lanes - accessories -
code check: every refusal spent no SP code; the next three creates are consecutive
55: no honest form sends has_spout, has_tag, or lanes; injected all three into a signed-in PATCH, got 200 changed 0, none stored, accessory steps stay fit_spout
56: spec change stored as Túi NGCS đỏ lớn 1793760654266 sửa, priceRefused true, stored price null, the screen states the price was refused without an error code
1 passed (18.6s)
```

Run 1 started on a database with no product rows, so row 49a got the literal `SP-00001`. Run 2 started after the seed cleared the product rows, so the master series continued at `SP-00006`. The spec asserts the `SP-\d{5}` series; `node scripts/check-platform.mjs codes` remains the proof that a fresh master series starts at 1.

## Final pair, after `pnpm verify`

The spec ran twice more in a row on the same database after the final assertion change. Row 49a got `SP-00021` and then `SP-00026`; both runs passed. The screenshots in this directory are from the second run of this final pair, so the row 49a screenshot carries `SP-00026`. Row numbers and refusal codes are unchanged.

```
run A: 49a SP-00021, 53 stored SP-00022, groups SP-00023, SP-00024, SP-00025, 1 passed (18.5s)
run B: 49a SP-00026, 53 stored SP-00027, groups SP-00028, SP-00029, SP-00030, 1 passed (19.2s)
```

## Rows 53 and 55 are injected

No honest form submits `lanes`, `has_spout`, or `has_tag`. The screen exposes no control with those names. Both rows were proved by a `fetch` from the signed-in page:

- Row 53: a signed-in `POST /api/catalog/products` with `lanes: 3` returned 400 `lanes_mismatch` and added no row. The same body with `lanes: 2` returned 201 and stored the product with derived `lanes` 2.
- Row 55: a signed-in `PATCH /api/catalog/products/<id>` with `has_spout: true`, `has_tag: true`, and `lanes: 2` returned 200 with `changed: 0`. The response carried no `has_spout` or `has_tag`, and the accessory steps stayed `["fit_spout"]`.

## Screenshots

| Row | File | Attempt |
| :--- | :--- | :--- |
| 49a | `49a-success.png` | create succeeds |
| 50 | `50-refused.png` | refused `tui_ngcs_needs_spout` |
| 51 | `51-refused.png` | refused `side_gusset_required` |
| 52 | `52-refused.png` | refused `laminated_roll_has_no_pouch_style` |
| 53 | `53-refused.png` | refused `lanes_mismatch` by injected request |
| 54 | `54-refused.png` | refused `duplicate_stock_product` |
| 55 | `55-success.png` | succeeds, injected fields ignored |
| 56 | `56-price-refused.png` | 200, spec stored, price refused |
| 57 | `57-refused.png` | refused `tag_not_allowed` |
| 58 | `58-refused.png` | refused `tag_not_allowed` |
| 59 | `59-refused.png` | refused `tui_ngcs_style_fixed` |
| 60 | `60-refused.png` | refused `tui_ngcs_print_fixed` |
| 61 | `61-refused.png` | refused `lanes_not_whole` |
| 62 | `62-refused.png` | refused `invalid_selling_price` |
