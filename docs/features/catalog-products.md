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

- **Open product tab and create drawer.** Navigate to `/catalog` and switch to `Sản phẩm`. Run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product`. The product list table renders with `STT`, `Tên sản phẩm`, `Nhóm`, `Kiểu túi`, `Kiểu in`, and `Giá bán`.
- **Create products and verify pouch-matrix refusals.** Run one product creation per group and verify checks 49a and 50 to 62 (missing spout on `tui_ngcs`, missing side gusset on `quad_seal`, `laminated_roll` with a pouch style, case 61 web 700 mm and finished 300 mm stores lanes 2 and spends the next `SP` code, a narrower pair returns `invalid_lanes`, duplicate stocked product, price authority refusal, zero selling price). Refusals add no product. The next successful creates stay consecutive after that lanes save. Run `pnpm test:e2e tests/e2e/product-master.spec.ts`.
- **Edit the current BOM.** Save two material lines, change one quantity and add a third material, confirm the drawer shows only the new lines, save that body again and confirm `changed` is 0, and confirm an unknown material returns `unknown_material` without changing the stored lines. Run `pnpm test:e2e tests/e2e/product-bom.spec.ts`.
- **Proof.** Inspect the screenshots under `.opencode/runs/2026-11-04-c3-phase-2/` and `.opencode/runs/2026-11-04-c4-bom/` or capture a fresh snapshot with `control-v3`.

## Gotchas

- `lanes` (`Số làn`) is `Math.floor(web_width_mm / finished_width_mm)` when both widths are set, and at least 1. `has_spout` and `has_tag` come from `closure` and `features`. None of the three is typed by hand.
- `tui_ngcs` is fixed to `stand_up_pouch`, `silk_screen`, and `closure = spout`, and allows at most one active product per `(size_class, colour)` pair.
- A manufactured product needs a current BOM before a sales order can confirm it. That check stays in the sales module.
