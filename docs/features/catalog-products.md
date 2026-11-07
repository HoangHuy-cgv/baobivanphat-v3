# Product spec and versioned BOM

Product master lets the Director, Workshop Manager, and Accountant define physical pouch/roll specifications across the four product groups (`Túi ghép`, `Màng cuộn ghép`, `Túi màng đơn`, `Túi NGCS`), derive lanes and accessory steps automatically, and maintain immutable BOM versions.

## Sub-features

- `product-create` creates a product with a sequential `SP-NNNNN` code and validates dimensions, style, closure, and print type against the pouch matrix.
- `product-refusals` rejects invalid group/style/closure combinations, non-integer lane ratios (`web_width_mm / finished_width_mm`), and duplicate `tui_ngcs` size+colour pairs without spending an `SP` code.
- `product-price-authority` allows only the Director and Accountant to set or edit `Đơn giá bán` (`selling_price`), refusing Workshop Manager saves that include a price.
- `product-bom-versioning` appends a new BOM version (`Phiên bản định mức`) each time material consumption lines are saved, keeping earlier versions readable in the drawer.

## How to get to it (user POV)

- Open `/catalog` (`Danh mục`), then choose tab `Sản phẩm` (`catalog-tab-product`).
- Choose `+ Thêm sản phẩm` (`open-create-product`) to open the create drawer.
- Choose a product row (`product-row`) to open its detail drawer, inspect derived `Số con` (`lanes`), `Bước phụ kiện`, and `Định mức vật tư (BOM)`, or choose `+ Phiên bản BOM mới` to save a new BOM version.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Workshop Manager, or Accountant (`0901000002`).

- **Open product tab and create drawer.** Navigate to `/catalog` and switch to `Sản phẩm`. Run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product`. The product list table renders with `STT`, `Tên sản phẩm`, `Nhóm`, `Kiểu túi`, `Kiểu in`, and `Giá bán`.
- **Create products and verify pouch-matrix refusals.** Run one product creation per group and verify checks 49a and 50–62 (missing spout on `tui_ngcs`, missing side gusset on `quad_seal`, `laminated_roll` with pouch style, non-whole lanes, duplicate stocked product, price authority refusal, zero selling price). Run `pnpm test:e2e tests/e2e/product-master.spec.ts`.
- **Create and inspect versioned BOMs.** Save BOM version 1 with two materials, save version 2 with three materials, verify version 1 remains unchanged, and verify unknown materials or edits to locked versions are refused. Run `pnpm test:e2e tests/e2e/product-bom.spec.ts`.
- **Proof.** Inspect the screenshots under `.opencode/runs/2026-11-04-c3-phase-2/` and `.opencode/runs/2026-11-04-c4-bom/` or capture a fresh snapshot with `control-v3`.

## Gotchas

- `lanes` (`Số con`), `has_spout`, and `has_tag` are derived from `web_width_mm / finished_width_mm`, `closure`, and `features` — they are never typed by hand.
- `tui_ngcs` is fixed to `stand_up_pouch`, `silk_screen`, and `closure = spout`, and allows at most one active product per `(size_class, colour)` pair.
- A product cannot be confirmed on a sales order until it has at least one BOM version (`unsaleable_product` refusal).
