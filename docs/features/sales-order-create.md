# Sales order lifecycle

Sales order lets Sales, Accountant, Workshop Manager, and Director create a quotation draft (`Báo giá nháp`) or priced order under a `DH-YYMM-NNN` code, price and attach a design file, confirm the order to `Đã chốt` (`sale`), inspect the five-column line quantity ledger (`SL`, `Nhận`, `SX`, `Giao`, `Còn`), perform Tier-1 edits with a reason before a child PO/print job locks the line, and cancel orders when no live child document exists.

## Sub-features

- `sales-draft-create` creates an order from the `Thêm đơn hàng` drawer with a customer, brand, print order type, and one or more product lines.
- `sales-confirm` validates prices, brand (for stocked bulk bags), single route across lines, design file, and active product BOM before moving `Báo giá nháp` to `Đã chốt` and opening the receivable.
- `sales-ledger-and-settlement` displays `Tổng cần thanh toán`, `Đã thu`, `Còn phải thu`, the tax breakdown table, and the five-column line ledger (`SL`, `Nhận`, `SX`, `Giao`, `Còn`), recomputing settlement automatically when `produced > 0`.
- `sales-tier1-edit` allows Director and Workshop Manager to edit quantity, unit price, or delivery date on a confirmed order with a required reason (writing one `Lịch sử sửa` row per changed field) until the first order PO or print job locks the record.
- `sales-cancel-and-isolation` allows cancelling a draft, restricts confirmed-order cancellation to the Director (refusing with `live_children` when a PO/work order/print job is open), and isolates each salesperson to their own customer book.

## How to get to it (user POV)

- Open `/sales` (`Bán hàng` in the sidebar).
- Filter tabs: `Tất cả` (`sales-filter-all`), `Báo giá nháp` (`sales-filter-draft`), `Đã chốt` (`sales-filter-sale`), ` Đã hủy` (`sales-filter-cancel`), or search in `Tìm đơn hàng` (`sales-search`).
- Choose `+ Thêm đơn hàng` (`open-create-order`) on the toolbar to open the create drawer (`create-order`).
- Choose any order row (`sales-row`) to open `sales-drawer` and inspect the property list, money strip, product quantity ledger (`sales-ledger-row`), tax breakdown, and `Lịch sử sửa`, or trigger `Gửi báo giá` (`sales-send`), `Chốt đơn` (`sales-confirm`), or `Hủy đơn` (`sales-cancel`).

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Seeded employees (`0901000003` Director, `0901000004` Sales, `0901000002` Accountant, `0901000001` Warehouse) and at least one active customer and product with a saved BOM exist.

- **Open create-order drawer.** Navigate to `/sales` and click `+ Thêm đơn hàng`. Run `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click open-create-order`. The `Thêm đơn hàng` drawer (`create-order`) appears with `Khách hàng` (`create-order-customer`), `Nhãn hàng` (`create-order-brand`), `Kiểu in`, line fields (`create-line-product`, `create-line-quantity`, `create-line-price`, `create-line-route`), `Thêm dòng`, and `Lưu` (`create-order-submit`).
- **Draft creation, ledger inspection, pricing, and confirmation.** Create an unpriced draft as Sales (`0901000004`), reopen the row in `sales-drawer` to verify the 5-column quantity ledger (`1.000 / 0 / 0 / 0 / 1.000`), price the line and attach a design file as Director (`0901000003`), then click `Chốt đơn` (`sales-confirm`) and verify the state badge reads `Đã chốt` and `Tổng cần thanh toán` / `Còn phải thu` update to `10.152.000 đ`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-S8-S9"`.
- **Refusal gates, live-children cancel block, cross-book isolation, and screen refusal.** Verify unpriced confirm refusal (`line_missing_price`), missing design file (`missing_design_file`), missing brand on stocked bags (`missing_brand`), mixed route refusal (`mixed_route`), reprint without prior completed order (`reprint_lock_unresolved`), Tier-1 lock after PO (`403`), cancel refusal with live PO child (`live_children` listing `Đơn mua hàng` in `action-children`), cross-seller book isolation (`403`), and Warehouse screen refusal on `/sales`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "sales refusals"`.
- **Tier-1 edit history and resend clock.** Confirm an order, edit both quantity and unit price with a reason as Director, and verify two rows appear in `Lịch sử sửa` (`quantity` `1000 → 1200`, `unit_price` `9400 → 9500`). Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "tier-1 history"`.
- **Proof.** Inspect `.opencode/runs/2026-11-06-sales/s1-list.png`, `s8-white-ledger.png`, `s2-after-confirm.png`, and `refusal-screen.png`, or capture a fresh ARIA + PNG pair via `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click open-create-order`.

## Gotchas

- Creating an order whose every line already has a unit price stamps it straight as `Đã chốt` (`sale`); leave the product's catalog selling price empty and omit the line price when testing `Báo giá nháp` (`draft`).
- For `tui_ngcs`, Sales may enter or adjust a line price at or above the catalog `selling_price`; any price below `selling_price` is refused (`below_list_price`).
- Close the `Thêm đơn hàng` drawer with `Escape`, the `×` button (`aria-label="Đóng"`), or a backdrop click after seeing the created `DH-YYMM-NNN` code strip.
