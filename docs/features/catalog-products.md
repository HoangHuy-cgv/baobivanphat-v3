# Product spec and current BOM

Product master lets authorized catalog roles define physical pouch and roll specifications across four product groups (`Túi màng ghép`, `Cuộn màng ghép`, `Túi màng đơn`, `Túi NGCS`), inspect derived lane count (`Số làn`) and accessory steps, set selling prices, and maintain each product's active material BOM.

## Sub-features

- `product-create` saves a product with technical group specifications (`Cấu trúc màng / Chất liệu`, kích thước, kiểu túi, đóng miệng, phụ kiện), optional customer ownership for custom bags/rolls, and optional selling price.
- `product-refusals` refuses incompatible style/closure/feature combinations, a roll web narrower than the finished width, or duplicate stock size-and-colour pairs.
- `product-price-authority` allows only Director and Accountant to enter or edit `Giá bán`, refusing price edits from Workshop Manager.
- `product-bom` edits and saves the active `Định mức vật tư` in place inside the product drawer while logging changes and skipping identical re-saves.

## How to get to it (user POV)

- Open `Danh mục` (`/catalog`) as Director (`0901000003`), Workshop Manager (`0901000005`), or Accountant (`0901000002`), then choose tab `Sản phẩm` (`catalog-tab-product`).
- Choose `Thêm sản phẩm` (`open-create-product`) to open the create drawer.
- Click a product row (`product-row`) to inspect `Số làn`, `Bước phụ kiện`, `Giá bán`, one-time `Phí khuôn in chờ thu` (when present), and edit `Định mức vật tư` (`bom-save`).

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Signed in as Director (`0901000003`), Workshop Manager (`0901000005`), or Accountant (`0901000002`).

- **Open product list and create drawer.** Navigate to `Danh mục`, switch to `Sản phẩm`, and run `node scripts/control-v3.mjs snapshot /catalog --phone 0901000003 --click catalog-tab-product`.
- **Exercise all four groups and spec rules.** Create one product per group, verify invalid matrix refusals, verify `Số làn` is computed from membrane widths (and narrower web width is refused), verify stock duplicate rejection, and verify Workshop Manager price refusal. Run `pnpm test:e2e tests/e2e/product-master.spec.ts`.
- **Edit current BOM.** Create materials, save two BOM lines inside the product drawer, update quantities, re-save identical lines (no duplicate log), and test unknown material refusal. Run `pnpm test:e2e tests/e2e/product-bom.spec.ts`.
- **Proof.** Reopen a product row from the `Sản phẩm` table and inspect its displayed specifications, `Số làn`, and `Định mức vật tư`.

## Gotchas

- `Số làn` and `Bước phụ kiện` are calculated automatically from widths, closure, handle, and features rather than edited manually.
- `Túi NGCS` keeps one stocked standing spout pouch per `(size, colour)` pair.
- Newly converted custom items from `Xin giá` start active without a BOM; Workshop Manager and Accountant define their BOM on this tab before workshop production or material purchasing starts.
