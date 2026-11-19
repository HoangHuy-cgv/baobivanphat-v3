# Product spec and current BOM

Product master lets authorized catalog roles define physical pouch and roll specifications across four product groups (`Túi màng ghép`, `Cuộn màng ghép`, `Túi màng đơn`, `Túi NGCS`). It also shows the derived lane count (`Số làn`) and the accessory steps, sets selling prices, and keeps each product's active material BOM.

## Sub-features

- `product-create` saves a product with technical group specifications (`Kích thước`, `Kiểu túi`, `Đóng miệng`, `Phụ kiện`), without an editable `Chất liệu` input (`BOM` owns material composition in the catalog). It also takes optional customer ownership for custom bags and rolls, and an optional selling price. Converted products from `Xin giá` keep their quoted `Chất liệu` strictly as a read-only reference until a BOM is entered.
- `product-refusals` refuses incompatible style/closure/feature combinations, a roll web narrower than the finished width, or duplicate stock size-and-colour pairs.
- `product-structure-immutable` refuses updates that change `productGroup`, `printType`, `pouchStyle`, `sealType`, `closure`, `handleType`, `features`, or `customerId` (`400 product_structure_immutable`); equal values resent by the edit form pass. Structural change requires a new product.
- `product-price-authority` lets only Director and Accountant enter or edit `Giá bán`. Workshop Manager price edits are refused.
- `product-bom` edits and saves the active `Định mức vật tư` in place inside the product drawer. It logs every change and skips identical re-saves.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) as Director (`0901000003`), Workshop Manager (`0901000005`), or Accountant (`0901000002`). Then choose tab `Sản phẩm` (`catalog-tab-product`).
- Choose `Thêm sản phẩm` (`open-create-product`) to open the create drawer.
- Click a product row (`product-row`) to inspect `Số làn`, `Bước phụ kiện`, `Giá bán`, and the one-time `Phí khuôn in chờ thu` (when present). The same drawer edits `Định mức vật tư` (`bom-save`).

## Driving it with Playwright & control-v3

- **Open product list and create drawer.** Navigate to `Danh mục`, switch to `Sản phẩm`, and run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product`.
- **Exercise all four groups and spec rules.** Create one product per group. Verify the invalid matrix refusals, and that `Số làn` is computed from membrane widths (a narrower web width is refused). Verify stock duplicate rejection, and the Workshop Manager price refusal. Run `pnpm test:e2e tests/e2e/product-master.spec.ts`.
- **Edit current BOM.** Create materials and save two BOM lines inside the product drawer. Update quantities and re-save identical lines, which adds no duplicate log. Test the unknown material refusal. Run `pnpm test:e2e tests/e2e/product-bom.spec.ts`.
- **Proof.** Reopen a product row from the `Sản phẩm` table and inspect its displayed specifications, `Số làn`, and `Định mức vật tư`.

## Gotchas

- The app calculates `Số làn` and `Bước phụ kiện` from widths, closure, handle, and features. Nobody edits them by hand.
- `Túi NGCS` keeps one stocked standing spout pouch per `(size, colour)` pair.
- Newly converted custom items from `Xin giá` start active without a BOM. Workshop Manager and Accountant define that BOM on this tab before workshop production or material purchasing starts.
