# Mua hàng

`Mua hàng` (`/purchase`) is the procurement and subcontracting hub for `Giám đốc` and `Kế toán`. It presents 3 desktop tabs: `Mua theo đơn`, `Gia công in lụa`, and `Mua vật tư kho`. The screen manages order-driven purchases, silk screen subcontracting, and shared raw material stock purchases adhering to the 5 Mandatory UI Laws and 4 Drawer Bans. `Kinh doanh` and `Thủ kho` are turned away with clean refusal copy.

## Sub-features

- `purchase-order-tab` lists order purchases and unfulfilled material needs with independent `Khách hàng` and `Sản phẩm` columns, inline 3px progress bars beneath quantities, and row-level `Tạo đơn mua` shortcuts (zero redundant toolbar button).
- `purchase-silk-tab` provides a unified newest-first queue of silk print orders and subcontracting jobs (`IN`) with multi-select checkboxes for batch dispatch, line total column, and single CTA `Tạo phiếu gửi in`.
- `purchase-stock-tab` lists shared factory stock purchases with segmented unit filters (`Tất cả`, `Vạn Phát`, `Máy thổi`), inline 3px progress bars, and single CTA `Tạo đơn mua`.
- `purchase-create-po` opens the 540px slide-over form drawer to create purchase orders from an order need or for shared factory stock.
- `purchase-view-po` displays purchase order details with lines table, 8% VAT summary, inline 1-step goods receipt, receipts history with per-receipt `Trả hàng` triggers, and pinned action buttons (`Hủy đơn`, `Chốt nhận đủ`). The money sheet prints `Tổng tiền hàng`, `VAT` and `Tổng cộng` from the stored purchase order, and it never divides the total to recover one of the other two.
- `purchase-receive-po` records physical goods receipts directly inline inside the purchase order view drawer with 1-step posting and optional short close (zero separate drawer).
- `purchase-return-po` provides a contextualized 540px return drawer launched directly from a specific posted receipt, with return reason chips, mandatory proof photo upload to Cloudflare R2, and automatic payable reduction in the background.
- `purchase-silk-dispatch` creates subcontracting print jobs combining mixed order lines, and its borderless printer SVG prints one A5 dispatch slip per job with the `IN` code, the date, the shop, one row per order line naming the order, unit (`túi` / `kg`) and sent quantity, two signature boxes, and no price or payable.
- `purchase-silk-return` records a return for one line or for many in one delivery; a line left at 0 brings nothing back and is skipped, and the job stays `partial` until every line is back.
- `purchase-refusal` shows clean refusal copy to unauthorized roles (`Kinh doanh`, `Thủ kho`).

## How to get to it (user POV)

- Open `Mua hàng` (`/purchase`) from the sidebar navigation.
- Switch between the 3 tabs: `Mua theo đơn`, `Gia công in lụa`, and `Mua vật tư kho`.
- On `Mua theo đơn`, click `Tạo đơn mua` on a need row to create an order-driven purchase order, or click any purchase order row to view its drawer.
- On `Gia công in lụa`, check order lines and click `Tạo phiếu gửi in` to dispatch to silk screen workshop.
- On `Mua vật tư kho`, filter by accounting unit (`Tất cả`, `Vạn Phát`, `Máy thổi`) or click `Tạo đơn mua` to replenish shared stock.
- Inside a purchase order drawer, choose `Nhập kho` to post goods arrival, `Chốt nhận đủ` to settle short deliveries, or `Trả hàng` to return defective goods with proof photo.

## Driving it with Playwright & control-v3

- **Open the three tabs.** Sign in as Director and open `/purchase`. Confirm all 3 tabs (`Mua theo đơn`, `Gia công in lụa`, `Mua vật tư kho`) and header alignment parity.
- **Order-driven PO lifecycle.** Create confirmed order, open `/purchase`, click `Tạo đơn mua`, select supplier, submit PO, open view drawer, receive goods, perform return with photo upload, and close short.
- **Silk subcontracting.** Select silk lines, click `Tạo phiếu gửi in`, submit dispatch slip, open print job view drawer, verify borderless printer SVG, print under print media and read the A5 slip, then return one line with the other lines at 0 and confirm the job stays `partial`.
- **Stock purchase.** Open `Mua vật tư kho`, toggle unit filters, click `Tạo đơn mua`, select material, quantity, and unit price, submit PO, and verify row appears with 3px progress bar.
- **Role gate.** Open `/purchase` as Warehouse or Sales and confirm refusal. Open as Accountant and confirm full access.
- **Stored money in the view drawer.** Create a stock purchase order, open `Mua vật tư kho`, click its row, and confirm `Tổng tiền hàng`, `VAT` and `Tổng cộng` show that order's own three amounts. `pnpm test:e2e tests/e2e/purchase-drawer-money.spec.ts` serves a synthetic order whose VAT is not 8% of its total and reads those three values back from the drawer.
- **Proof.** Run `pnpm test:e2e tests/e2e/purchase.spec.ts` and read the final screen of each test in the `e2e-screenshots-<shard>` artifact on the PR.

## Gotchas

- Purchase orders strictly carry 8% statutory VAT matching sales orders.
- Custom printed film is isolated by product and never pooled with plain film.
- All table cells and drawers display short `name` only, never legal `full_name` or machine codes (`PO-`, `PN-`, `IN-`, `DH-`). The A5 dispatch slip is the one paper surface: it carries `IN-` and the product's material spec, which Law 1 allows on paper and bans on screen.
- Return drawer requires a valid JPEG/PNG/WebP image `<= 5 MiB` stored in Cloudflare R2.
- Closing short (`Chốt nhận đủ`) settles payables strictly to actual net received quantity.
- Every sample purchase order carries 8% VAT, so a drawer that divides the total by 1.08 still matches those samples. Only an order whose VAT is not 8% of its total proves the drawer reads the stored money.
