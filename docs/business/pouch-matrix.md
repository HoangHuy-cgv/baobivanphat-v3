# v3 pouch matrix

The pouch is not one field. It is five independent facts. v2 folded them into one column called
`pouchStyle`, so "túi xếp hông hàn lưng" and "túi xếp hông" became two styles that describe one bag.

Dimensions, in order of decision:

1. `product_group` — what is being sold
2. `pouch_style` — the physical construction
3. `seal_type` — where the longitudinal seal sits
4. `closure` — what closes or fits the mouth
5. `feature` — extras that are not construction

Only `product_group` and `pouch_style` are mandatory. The rest are optional.

## 1. Product groups

| Code | Label | Unit | Stock | Workshop |
| :--- | :--- | :--- | :--- | :--- |
| `laminated_pouch` | Túi màng ghép | `piece` | no | by route |
| `laminated_roll` | Cuộn màng ghép | `meter` | no | laminate, slit |
| `single_film_pouch` | Túi màng đơn | `kg` | yes | none |
| `tui_ngcs` | Túi NGCS | `piece` | yes | accessory only |

`laminated_roll` has no pouch style. A roll is a roll.

## 2. Pouch styles

Names follow the supplier-facing construction name, not the marketing name. `doypack` is a former
trademark; it lives in the alias column only.

| Code | Label | Construction | v2 alias | Status |
| :--- | :--- | :--- | :--- | :--- |
| `stand_up_pouch` | Túi đáy đứng | W-fold bottom, longitudinal back seal, stands on its base | `standup_doypack` | settled |
| `three_side_seal` | Túi 3 biên | Two panels, sealed on three edges, no longitudinal seal | `three_side_seal` | settled |
| `side_gusset` | Túi xếp hông | Vertical side folds, longitudinal back seal | `side_gusset`, `side_gusset_center_seal` | settled |
| `flat_bottom_pouch` | Túi 8 cạnh | Separate bottom panel plus two side gussets, 4 vertical + 4 bottom seals | `flat_bottom_box_pouch` | settled |
| `quad_seal` | Túi 4 biên | Two panels plus two side gussets, 4 vertical seals, no separate bottom panel | `four_side_seal` | settled |
| `pillow_bag` | Túi lưng giữa | Laminated tube, longitudinal back seal, no gusset, no bottom panel | `center_seal` | settled |
| `t_shirt_bag` | Túi quai thỏ | Tube, bottom seal, two die-cut handles forming a vest mouth | `t_shirt` | settled |
| `die_cut_handle` | Túi hột xoài | Flat bag, bottom seal, one oval die-cut handle punched in the body | `die_cut` | settled |

Two corrections against v2:

- `side_gusset_center_seal` is deleted. A side gusset bag is already back-sealed; the two codes described one bag.
- `side_gusset_standup` is deleted. A side gusset and a bottom gusset are mutually exclusive on one bag; if a bag has eight seals it is `flat_bottom_pouch`.

## 3. Seal type

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `back_center` | Hàn lưng giữa | Longitudinal seal down the centre of the back |
| `back_offset` | Hàn lưng lệch | Same seal, offset to one side |
| `none` | Không hàn dọc | No longitudinal seal; the bag is sealed only on its edges |

## 4. Closure

| Code | Label | Meaning |
| :--- | :--- | :--- |
| `open` | Miệng hở | Customer heat-seals it themselves |
| `zipper` | Zipper bấm | Press-to-close |
| `zipper_slider` | Zipper kéo | Slider |
| `adhesive_tape` | Dán keo | Pressure-sensitive reseal tape, fold over and press |
| `spout` | Vòi | A fitment is welded into the mouth |

Spout sizes are inner diameter. `spout_16_corner` is a corner spout set at 45 degrees in the top edge,
not a 45-degree cone. Its flange is 52 mm.

| Code | Label | Note |
| :--- | :--- | :--- |
| `spout_10_center` | Vòi 10 | 10 mm ID, centre |
| `spout_16_corner` | Vòi 16 góc | 16 mm ID, 18 mm OD, 52 mm flange, corner at 45 degrees |
| `spout_22` | Vòi 22 | 22 mm ID |

## 5. Features

Not construction, not closure. v2 put two of these in the style list, which is why the list grew to eleven.

| Code | Label | Applies to |
| :--- | :--- | :--- |
| `tear_notch` | Rãnh xé | any pouch |
| `hang_hole` | Lỗ treo | any pouch |
| `fold_over_header` | Ép đầu gập | `single_film_pouch` |
| `handle_fit` | Dập quai | laminated groups with accessory step |

## 6. Matrix — group by style

| Style | laminated_pouch | laminated_roll | single_film_pouch | tui_ngcs |
| :--- | :---: | :---: | :---: | :---: |
| `stand_up_pouch` | yes | — | — | **yes, fixed** |
| `three_side_seal` | yes | — | — | — |
| `side_gusset` | yes | — | — | — |
| `flat_bottom_pouch` | yes | — | — | — |
| `quad_seal` | yes | — | — | — |
| `pillow_bag` | yes | — | — | — |
| `t_shirt_bag` | — | — | yes | — |
| `die_cut_handle` | — | — | yes | — |

## 7. Matrix — style by required dimensions

| Style | Length | Width | Bottom | Side | Thickness |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `stand_up_pouch` | yes | yes | yes | — | yes |
| `three_side_seal` | yes | yes | — | — | yes |
| `side_gusset` | yes | yes | — | yes | yes |
| `flat_bottom_pouch` | yes | yes | yes | yes | yes |
| `quad_seal` | yes | yes | — | yes | yes |
| `pillow_bag` | yes | yes | — | — | yes |
| `t_shirt_bag` | yes | yes | — | — | yes |
| `die_cut_handle` | yes | yes | — | — | yes |

`quad_seal` requires a side dimension because the bag has gussets. v2 wrote the four-side bag as
length/width/thickness only, which described the flat sachet, not the quad seal.

## 8. Matrix — style by closure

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

`tui_ngcs` is fixed to `stand_up_pouch` + `spout` + `silk_screen`.

## 9. Matrix — accessories and print

An accessory is not a closure and not a style. It is a work step or a purchased part.

| Accessory | Code | Where it runs | laminated_pouch in_house | combine | trading | tui_ngcs | single_film_pouch |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Spout | `fit_spout` | work step | by spec | by spec | — | **required** | — |
| Handle | `fit_handle` | work step | by spec | by spec | — | by spec | — |
| Tag | `fit_tag` | work step | by spec | by spec | in purchase | by spec | print job note |

Accessory order is always spout, then handle, then tag.

| Print type | Where | Who pays |
| :--- | :--- | :--- |
| `no_print` | nowhere | — |
| `silk_screen` | external print shop, via `print_job` | per returned quantity |
| `rotogravure` | supplier, inside the purchase order | inside the PO |
| `offset` | supplier, inside the purchase order | inside the PO |

## 10. v2 to v3 style map

| v2 | v3 |
| :--- | :--- |
| `standup_doypack` | `stand_up_pouch` |
| `three_side_seal` | `three_side_seal` |
| `center_seal` | `pillow_bag` |
| `side_gusset` | `side_gusset` + seal `back_center` |
| `side_gusset_center_seal` | deleted, duplicate of `side_gusset` |
| `side_gusset_standup` | deleted, mutually exclusive with a side gusset |
| `flat_bottom_box_pouch` | `flat_bottom_pouch` |
| `four_side_seal` | `quad_seal` |
| `t_shirt` | `t_shirt_bag` |
| `die_cut` | `die_cut_handle` |
| `fold_over_top` | feature `fold_over_header`, not a style |
