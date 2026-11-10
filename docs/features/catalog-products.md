# Product spec and current BOM

Product master lets the Director, Workshop Manager, and Accountant define physical pouch and roll specifications across the four product groups (`Túi ghép`, `Màng cuộn ghép`, `Túi màng đơn`, `Túi NGCS`), derive lanes and accessory steps, and keep one current BOM.

## Sub-features

- `product-create` creates a product with a sequential `SP-NNNNN` code and validates dimensions, style, closure, and print type against the pouch matrix.
- `product-refusals` rejects invalid group, style, and closure combinations, a web narrower than the finished width (`invalid_lanes`), and duplicate `tui_ngcs` size and colour pairs without spending an `SP` code.
- `product-price-authority` allows only the Director and Accountant to set or edit `Đơn giá bán` (`selling_price`), refusing Workshop Manager saves that include a price.
- `product-bom` keeps one current BOM. `Lưu định mức` writes the posted lines in place. A second save of the same lines writes nothing.

## How to get to it (user POV)

- Open `/catalog` (`Danh mục`), then choose tab `Sản phẩm` (`catalog-tab-product`).
- Choose `+ Thêm sản phẩm` (`open-create-product`) to open the create drawer.
- Choose a product row (`product-row`) to open its detail drawer, inspect derived `Số làn` (`lanes`), accessory steps, and `Định mức vật tư`, or choose `Lưu định mức` (`bom-save`) to save the current lines.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Workshop Manager, or Accountant (`0901000002`).

- **Open product tab and create drawer.** Navigate to `/catalog` and switch to `Sản phẩm`. Run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product`. The product list table renders per [docs/designs/ui-list-drawer-contract.md](../designs/ui-list-drawer-contract.md) (with Stage 2 `UI-CATALOG` retiring the legacy `Lanes` column in favour of `Quy cách tóm tắt` and `Giá bán`).
- **Create products and verify pouch-matrix refusals.** Run one product creation per group and verify pouch-matrix refusals (missing spout on `tui_ngcs`, missing side gusset on `quad_seal`, `laminated_roll` with a pouch style, web 700 mm and finished 300 mm storing `lanes = 2` and spending the next `SP` code, a narrower pair returning `invalid_lanes`, duplicate stocked product, price authority refusal, and zero selling price). Refusals add no product, and subsequent valid creates remain consecutive. Run `pnpm test:e2e tests/e2e/product-master.spec.ts`.
- **Edit the current BOM.** Save two material lines, change one quantity and add a third material, confirm the drawer shows only the new lines, save that body again and confirm `changed` is 0, and confirm an unknown material returns `unknown_material` without changing the stored lines. Run `pnpm test:e2e tests/e2e/product-bom.spec.ts`.
- **Proof.** Capture a fresh snapshot with `control-v3` under `test-results/evidence/control-v3/` or run the Playwright test suite.

## Gotchas

- `lanes` (`Số làn`) is `Math.floor(web_width_mm / finished_width_mm)` when both widths are set, and at least 1. `has_spout` and `has_tag` come from `closure` and `features`. None of the three is typed by hand.
- `tui_ngcs` is fixed to `stand_up_pouch`, `silk_screen`, and `closure = spout`, and allows at most one active product per `(size_class, colour)` pair.
- Fixed-group manufactured products (`laminated_roll`, `tui_ngcs`) need a current BOM at `Chốt đơn` (`confirmGate`); `laminated_pouch` checks active BOM (`400 product_not_saleable`) when `workshop_manager`/`director` picks `in_house`, `combine`, or `trading` with tag in `POST /route` after Stage 3 ships.
