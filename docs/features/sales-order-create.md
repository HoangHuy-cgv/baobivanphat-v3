# Sales order lifecycle

Sales (`Đơn hàng` / `/sales`) lets `sales` (own book), `accountant`, and `director` create a quotation draft (`Báo giá nháp`) or priced order under a `DH-YYMM-NNN` code, attach a placeholder design filename, confirm the order to `Đã chốt` (`sale`), inspect stage progress and the money lines, edit a draft or a confirmed `sale` order (`accountant`/`director` only, with a reason) before any child `PO`/`SX`/`IN`/`PX` exists, and cancel orders (`draft` by creator/`sales`/`accountant`/`director`; `sale` strictly by `director` when no live child exists).

## Sub-features

- `sales-draft-create` creates an order from `Tạo đơn hàng` drawer with a customer, brand, print order type, single `print_type` across lines, and product lines (`Tuyến` stays `null` until `workshop_manager`/`director` selects it after `Gate 1`).
- `sales-confirm` validates prices (`invalid_unit_price` when `sales` sets `tui_ngcs` `< selling_price`), brand (for stocked bulk bags), single `print_type` (`mixed_print_type`), group cohesion (`mixed_route`), fixed-group BOM (`laminated_pouch` BOM is validated later when `Tuyến` is picked in `POST /route`), and design file before moving `Báo giá nháp` to `Đã chốt` and opening the receivable.
- `sales-ledger-and-settlement` displays the five money lines (`Tổng tiền`, `VAT 8%`, `Tổng cần thanh toán`, `Đã thu`, `Còn phải thu`) to the right of a portrait design frame, with a short rule under `VAT` and under `Đã thu`. A stage bar (`Nhận`, `SX`, `Giao`) appears only when that stage quantity is above zero. Settlement still recomputes as `settled_qty = produced > 0 ? produced : ordered`.
- `sales-confirmed-edit` allows `director` and `accountant` to edit lines, quantities, and order fields on a confirmed order with a required `Lý do sửa` (`change_log`) until any child `PO`, `SX`, `IN`, or `PX` exists (`workshop_manager` switches `Tuyến` via `/route` before `PO`/`SX` without entering order `edit`).
- `sales-cancel-and-isolation` allows cancelling a `draft`, restricts confirmed-order cancellation to `director` (refusing with `409 live_children` listing active children newest-first), keeps `PX` sub-views read-only for `sales`, and isolates each salesperson to their own customer book.

## How to get to it (user POV)

- Tabs are `Đang xử lý` (`sales-tab-open`), `Hoàn thành` (`sales-tab-done`), and `Đã hủy` (`sales-tab-cancel`). Columns are `Ngày`, `Khách hàng`, `Nhãn hàng`, `Số lượng`, `Trạng thái`, `Tổng cần thanh toán`, `Đã thu`, and `Còn phải thu`.
- Open `/sales` (`Đơn hàng` after Stage 3; currently `Bán hàng` in pre-Stage-3 UI).
- Choose `Tạo đơn hàng` (`open-create-order`) on the toolbar to open the create drawer (`create-order`).
- Choose any order row (`sales-row`) to open the `540px` drawer (`sales-drawer`). The header is the customer, the state pill, a print icon (`In`), and `Đóng`. The body is the line table, then a portrait design frame (`sales-detail-design`, click opens `sales-design-zoom`) beside the money lines, then `<details>` for `Chứng từ liên quan`, `Trục in và quy cách`, and `Lịch sử sửa`. The footer holds `Hủy đơn` on the left and `Sửa` (`sales-edit`) plus `Chốt đơn` (`sales-confirm`) on the right.

## Driving it with Playwright & control-v3

Preconditions:

- App is healthy at `http://localhost:5173` (`node scripts/control-v3.mjs doctor` reports `usable: true`).
- Seeded employees (`0901000003` Director, `0901000004` Sales, `0901000002` Accountant, `0901000001` Warehouse) and at least one active customer and product with a saved BOM exist.

- **Open create-order drawer.** Navigate to `/sales` and click `open-create-order`. Run `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click open-create-order`. The order create drawer appears with `Khách hàng` (`create-order-customer`), `Nhãn hàng` (`create-order-brand`), `Loại đơn`, line fields (`create-line-product`, `create-line-quantity`, `create-line-price`), and `Lưu` (`create-order-submit`).
- **Draft creation, ledger inspection, pricing, and confirmation.** Create an unpriced draft as Sales (`0901000004`), reopen the row in `sales-drawer`, and verify `ledger-ordered` plus no stage bar on a new draft. Click `sales-detail-design` and leave the zoom with `Escape` without closing the drawer. Price the line and attach a design file as Director (`0901000003`), then click `Chốt đơn` (`sales-confirm`) and verify `Đã chốt` and updated `Tổng cần thanh toán` / `Còn phải thu`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-S8-S9"`.
- **Refusal gates, live-children cancel block, cross-book isolation, and screen refusal.** Verify unpriced confirm refusal (`line_missing_price`), missing design file (`missing_design_file`), missing brand on stocked bags (`missing_brand`), reprint without prior completed order (`reprint_lock_unresolved`), Sales editing a confirmed order (`403`), and edit after child doc (`400` `line_locked_by_child`). Cancel with a live PO child returns `live_children` and lists `Đơn mua hàng` in `action-children`. A second salesperson's book is hidden (`403`). Warehouse is refused on `/sales`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "sales refusals"`.
- **Confirmed edit history.** Confirm an order, edit quantity and unit price with a reason as Director, and verify two rows appear in `Lịch sử sửa` (`quantity` `1000 → 1200`, `unit_price` `9400 → 9500`). Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "confirmed edit history"`.
- **Proof.** Compare [scratch/order-frame/shot-list.png](../../scratch/order-frame/shot-list.png), [scratch/order-frame/shot-view.png](../../scratch/order-frame/shot-view.png), and [scratch/order-frame/shot-create.png](../../scratch/order-frame/shot-create.png) with the signed-off samples beside them. Capture a fresh ARIA + PNG pair via `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-row`.

## Gotchas

- Creating an order whose every line already has a unit price stamps it straight as `Đã chốt` (`sale`); leave the product's catalog selling price empty and omit the line price when testing `Báo giá nháp` (`draft`).
- For `tui_ngcs`, `sales` may enter or adjust a line price at or above catalog `selling_price`; any price below `selling_price` is refused with `400 invalid_unit_price` (never `below_list_price`).
- Close the drawer with `Escape`, the `×` button (`aria-label="Đóng"`), or a backdrop click after seeing the created `DH-YYMM-NNN` code strip.
