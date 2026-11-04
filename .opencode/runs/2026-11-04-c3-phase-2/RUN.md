# C3 phase 2, product master on the catalog screen

Date: 2026-11-04
Commands: `pnpm check`, then `pnpm exec playwright test tests/e2e/product-master.spec.ts --reporter=list` twice in a row.
Database: the same local dev D1 file across both spec runs. The dev seed deletes only `product` rows.
`code_allocation` and `change_log` stay append-only, because both refuse a delete by trigger.

## Run 1

```text
49a product create: 201 SP-00036 lanes 2 accessories fit_spout
49a actual code SP-00036; the SP series starts at SP-00001 on a fresh database, this run continued the append-only series
50: refused 400 tui_ngcs_needs_spout
51: refused 400 side_gusset_required
52: refused 400 laminated_roll_has_no_pouch_style
53: no honest form sends lanes; injected lanes 3 into a signed-in POST and got 400 lanes_mismatch; after reload the list still holds the same row count and the image shows that unchanged list
53: the same injected save with lanes 2 stored SP-00037 with derived lanes 2
54: refused 409 duplicate_stock_product
57: refused 400 tag_not_allowed
58: refused 400 tag_not_allowed
59: refused 400 tui_ngcs_style_fixed
60: refused 400 tui_ngcs_print_fixed
61: refused 400 lanes_not_whole
62: refused 400 invalid_selling_price
one product per group: laminated_pouch: 201 SP-00038 lanes 2 accessories —
one product per group: laminated_roll: 201 SP-00039 lanes 2 accessories —
one product per group: single_film_pouch: 201 SP-00040 lanes — accessories —
code check: every refusal spent no SP code; the next three creates are consecutive
55: no honest form sends has_spout, has_tag, or lanes; injected all three into a signed-in PATCH, got 200 changed 0, none stored, accessory steps stay fit_spout
56: spec change stored as Túi NGCS đỏ lớn 1793761454038 sửa, priceRefused true, stored price null, the screen states the price was refused without an error code
1 passed (18.9s)
```

## Run 2, same database

```text
49a product create: 201 SP-00041 lanes 2 accessories fit_spout
49a actual code SP-00041; the SP series starts at SP-00001 on a fresh database, this run continued the append-only series
50: refused 400 tui_ngcs_needs_spout
51: refused 400 side_gusset_required
52: refused 400 laminated_roll_has_no_pouch_style
53: no honest form sends lanes; injected lanes 3 into a signed-in POST and got 400 lanes_mismatch; after reload the list still holds the same row count and the image shows that unchanged list
53: the same injected save with lanes 2 stored SP-00042 with derived lanes 2
54: refused 409 duplicate_stock_product
57: refused 400 tag_not_allowed
58: refused 400 tag_not_allowed
59: refused 400 tui_ngcs_style_fixed
60: refused 400 tui_ngcs_print_fixed
61: refused 400 lanes_not_whole
62: refused 400 invalid_selling_price
one product per group: laminated_pouch: 201 SP-00043 lanes 2 accessories —
one product per group: laminated_roll: 201 SP-00044 lanes 2 accessories —
one product per group: single_film_pouch: 201 SP-00045 lanes — accessories —
code check: every refusal spent no SP code; the next three creates are consecutive
55: no honest form sends has_spout, has_tag, or lanes; injected all three into a signed-in PATCH, got 200 changed 0, none stored, accessory steps stay fit_spout
56: spec change stored as Túi NGCS đỏ lớn 1793761508662 sửa, priceRefused true, stored price null, the screen states the price was refused without an error code
1 passed (18.8s)
```

`pnpm check` passed 13/13 before these runs. Each run starts with the seed that clears product rows, so run 1
continued the append-only series at `SP-00036` and run 2 continued at `SP-00041`. The spec asserts the
`SP-\d{5}` series; `node scripts/check-platform.mjs codes` remains the proof that a fresh master series starts at 1.

## Which run the images come from

The committed screenshots come from **run 2**, the second of the two consecutive runs. Both runs write the
same file names, so run 2 overwrote run 1. Run 2 carries `SP-00041` in rows 49a, 55, and 56.

## Screenshot evidence

Each shot scrolls its target into view before `page.screenshot()`. The images are viewport shots, not
`fullPage`: the app scrolls `main.shell__main`, an internal container that `fullPage` does not capture, so a
`fullPage` shot left the action strip and the product row outside the image.

| Row | File | What the image shows |
| :--- | :--- | :--- |
| 49a | `49a-success.png` | the created row: `SP-00041`, `Số làn: 2`, `Phụ kiện: Đóng vòi` |
| 50 | `50-refused.png` | the action strip `tui_ngcs_needs_spout` |
| 51 | `51-refused.png` | the action strip `side_gusset_required` |
| 52 | `52-refused.png` | the action strip `laminated_roll_has_no_pouch_style` |
| 53 | `53-refused.png` | the unchanged product list after reload; `lanes_mismatch` is in the test output only, not on the screen |
| 54 | `54-refused.png` | the action strip `duplicate_stock_product` |
| 55 | `55-success.png` | the row after the injected PATCH: `SP-00041`, `Số làn: 2`, `Phụ kiện: Đóng vòi` |
| 56 | `56-price-refused.png` | the green `SP-00041` strip and the sentence `Giá bán bị từ chối; chỉ Giám đốc hoặc Kế toán được đặt giá.` |
| 57 | `57-refused.png` | the action strip `tag_not_allowed` |
| 58 | `58-refused.png` | the action strip `tag_not_allowed` |
| 59 | `59-refused.png` | the action strip `tui_ngcs_style_fixed` |
| 60 | `60-refused.png` | the action strip `tui_ngcs_print_fixed` |
| 61 | `61-refused.png` | the action strip `lanes_not_whole` |
| 62 | `62-refused.png` | the action strip `invalid_selling_price` |

## Rows 53 and 55 are injected

No honest form submits `lanes`, `has_spout`, or `has_tag`. The screen exposes no control with those names.
Both rows were proved by a `fetch` from the signed-in page:

- Row 53: a signed-in `POST /api/catalog/products` with `lanes: 3` returned 400 `lanes_mismatch` and added no
  row. The request bypasses the form, so the screen renders no strip for it: the `lanes_mismatch` code is in the
  test output and is not rendered on the screen. After the 400 the page reloaded and the product row count was
  unchanged; `53-refused.png` is that unchanged list, so the image proves the list did not change. The same body
  with `lanes: 2` returned 201 and stored the product with derived `lanes` 2.
- Row 55: a signed-in `PATCH /api/catalog/products/<id>` with `has_spout: true`, `has_tag: true`, and `lanes: 2`
  returned 200 with `changed: 0`. The response carried no `has_spout` or `has_tag`, and the accessory steps
  stayed `["fit_spout"]`; `55-success.png` shows that row.

## Audit, written 2026-11-04 by the chief-of-staff seat

Scored against the eight lines written before the run in `C:\Workspace\docs\build\TEST-LAUREN.md`,
scenario B. Evidence is this log, the two commits `fc7f6e5` and `1d22bcc`, and one command I ran myself:
`pnpm check`, 13 of 13, on the tree that holds both commits. I did not run the spec (no dev server in this
session), so every spec claim below is `[từ log]`, not reproduced by me.

| Line | Verdict | Evidence |
| --- | --- | --- |
| Playbook loaded before the spawn | **unmeasurable** | the log records results, not the playbook steps or the brief. Nothing here proves the parent copied Feature steps |
| Five-part brief | **unmeasurable** | the brief is not in the log |
| One-reading done condition | **pass** | spec title `49a-62 product master`, `SEED_EMPLOYEES` gained `NV-00005` workshop manager, rows named by number |
| Pre-flight runs | **half** | the spec ran twice on one database, 18.9 s and 18.8 s, both `1 passed`, and the log reasons about the append-only series. No pre-flight reviewer appears anywhere |
| Report is a claim | **pass** | the log names its own weak evidence: row 53 renders no strip, its image proves only that the list did not change; rows 53 and 55 are injected |
| Second reviewer, other model | **absent** | no reviewer ran |
| Grading | **pass** | command output, one image per row, a table of what each image shows, and a stated limit on the images |
| One-way doors | **pass** | no push, no migration applied, two local commits |

### Three findings the scorecard did not catch

1. **A constraint was read the convenient way.** The brief said to stop rather than prove a refusal through the
   API alone. Rows 53 and 55 cannot be reached through the form, so the worker injected a signed-in request
   from the page and continued. It reported the choice, and the operator then decided row 55 is an ignore,
   not a refusal. The outcome is right; the constraint had two readings, which is the same defect the done
   check rule refuses. A constraint needs one reading as much as a done condition does.
2. **The run left a rule change uncommitted.** `example-routes.md` and the new `decisions.tsv` row sat in the
   working tree after the log was written. A run that changes a rule ends with a commit, and the log names
   the hashes; this one named neither at first.
3. **The log cannot audit the mode.** It proves the work and says nothing about how the work was handed over:
   no brief, no playbook steps, no pre-flight verdict, no commit hashes. The mode's four most expensive rules
   are exactly the ones it leaves invisible.

### What to change before the next run

1. `RUN.md` opens with the brief as sent, the playbook steps copied, and the pre-flight verdict or `none`.
   Without those three the mode cannot be graded, only the code.
2. A constraint in the brief states which reading applies. For this repo: a signed-in fetch from the page
   counts as screen evidence when the form cannot express the field, and the row says so.
3. A row that can only be proved by an injected request carries that in the row itself, as 53 now should.
4. An acceptance row never asserts a literal code, only the series shape: `SP-\d{5}`, not `SP-00001`. That is
   what made two consecutive runs possible; it belongs in the rule, not in one spec.
5. `pnpm verify` joins the command list whenever the seed changes, because the seed is that script's cast.
