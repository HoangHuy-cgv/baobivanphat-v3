# Sales order lifecycle (`Đơn hàng`)

Sales orders (`/sales`) manage live customer orders for priced catalog products. The screen covers draft creation, receipt voucher collection (`PT`), and confirmation (`Chốt đơn`). Route selection on laminated pouches, pre-child edits, and cancellation are planned rows in [FEATURES.md](../FEATURES.md) (S3, S5, S6) and no spec drives them yet.

## Sub-features

- `sales-draft-create` opens the creation drawer matching the signed-off order template (`Khách hàng` + `Thương hiệu`, 4 group chips locking after line 1, conditional 3 print-order chips, product picker, 4-column lines sheet with decimal `kg`/`m` or integer `túi` and applicable `Trục in`/`Khuôn in` row, 3:4 sample design frame beside 5 money rows, `Ghi chú`). Every new order saves as a draft.
- `sales-receipt-and-confirm` keeps the view drawer clean and shows no unsolicited reminder banners. Sales can draft a receipt (`Nháp`). Accountant or Director can record and post receipts directly through a minimal inline control (**4 account chips `Sacombank | ACB | Vietcombank | Tiền mặt`, amount input, and `Lập phiếu thu` button**). Authorized roles click `Chốt đơn`, which shows a Vietnamese refusal only if the required deposit or the order checks fail.
- `sales-route-switch` lets Workshop Manager and Director switch the 3-button `Tuyến` (`Tự sản xuất | Kết hợp | Thương mại`) on confirmed laminated-pouch orders. The switch happens before purchasing or production begins. Workshop Manager still cannot create, edit, or cancel orders.
- `sales-production-settlement` reads each line's production ledger. A line bills its ordered quantity only while produced is zero; once its terminal step reports output, `Tổng cần thanh toán` follows the produced quantity, below or above the order, with no manual button. The drawer's `Số lượng` and `Thành tiền` on that row use the same settled quantity, so the line row and `Tiền hàng` never disagree.
- `sales-edit-history-and-cancel` (planned, [FEATURES.md](../FEATURES.md) S3, S5, S6) locks `Khách hàng` once the order is paid or confirmed. Confirmed pre-child edits require `Lý do sửa` (`Kế toán`/`Giám đốc`) and re-validate group, print type, physical spec, and customer ownership exactly like a draft save ([flow.md §2.3](../business/flow.md)). The drawer toggles `Đã xuất hóa đơn` and manages linked vouchers inside the collapsible `Chứng từ liên quan` section. A draft that carries a posted `PT` shows sales the `refusal/ask_accountant_release_deposit` hand-off instead of an unlink action ([money.md §4](../business/money.md)). Cancellation on confirmed orders is Director-only, and it is blocked when live child records exist.

## How to get to it (user POV)

- Open `Đơn hàng` (`/sales`) from the sidebar.
- Switch tabs `Đang xử lý` (`sales-tab-open`), `Hoàn thành` (`sales-tab-done`), and `Đã hủy` (`sales-tab-cancel`). Post-delivery orders with open receivables stay in `Đang xử lý` until paid in full.
- Choose `Tạo đơn hàng` (`sales-create-open`) to open the create drawer.
- Click any row (`Ngày | Khách hàng | Thương hiệu | Số lượng | Trạng thái | Tổng cần thanh toán | Đã thu | Còn phải thu`) to open the view drawer. The drawer has `In`, the borderless product lines + tooling row, the 3:4 design thumbnail (zoomable) beside the 5 money lines, the inline receipt or `Tuyến` action, collapsible sections (`Chứng từ liên quan`, `Trục in & Quy cách`, `Lịch sử sửa`), and footer actions (`Hủy đơn`, `Sửa`, `Chốt đơn`).

## Driving it with Playwright & control-v3

- **Open list and create drawer.** Open `/sales` and click `Tạo đơn hàng`. Run `node scripts/control-v3.mjs snapshot /sales --phone 0901000003 --click sales-create-open`. Confirm no `STT` column renders and the drawer follows the signed-off template.
- **Draft creation, inline receipt collection, approval, and confirm.** Create a prepaid draft as Sales (`0901000004`) and attempt `Chốt đơn` prematurely, which is refused. Create a draft `PT` (`Sacombank` / `ACB` / `Vietcombank` / `Tiền mặt`). Approve `Ghi sổ` as Accountant (`0901000002`), then click `Chốt đơn`. Verify `Đã chốt` and the updated `Đã thu` and `Còn phải thu`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S1-S2-Gate1"`.
- **Cylinder deposit order, Workshop Manager route switch, invoice flag, and refusals.** Confirm a rotogravure cylinder order. Verify Workshop Manager sees no create/edit/cancel buttons while switching `Tuyến` (`Kết hợp`). Toggle `Đã xuất hóa đơn` as Accountant. Confirm the cross-customer custom product refusal and that Warehouse sees `Không có quyền`. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S3 Rotogravure"`.
- **Phone 390 create line row and detail CTA.** Open `/sales` at `390×844` as Sales, confirm `Tạo đơn hàng` stays inside the viewport, add a priced `Túi NGCS` line, and confirm the product/qty/price/add controls keep usable widths, `Lưu đơn nháp` is enabled, fully visible, and tappable. After the `201`, confirm `Chốt đơn` in the open detail drawer is visible, tappable, and the drawer has no sideways overflow. Run `pnpm test:e2e tests/e2e/sales.spec.ts -g "S4 Mobile 390"`.
- **Proof.** Read the CI `e2e-screenshots-<shard>` artifact on the PR. Reopen the updated order drawer and confirm the persisted `Đã thu`, `Còn phải thu`, `Tuyến`, and `Lịch sử sửa`.

## Gotchas

- Orders with unprinted specifications omit the design image frame and the print-order type buttons.
- Unpriced catalog items must go through `Xin giá` before they appear in `Đơn hàng`.
- Custom `Túi màng ghép` and `Cuộn màng ghép` orders accept multiple print-design lines only when they share one identical physical specification, and they allow per-line design file paths. Mass-market `Túi NGCS` and `Túi màng đơn` orders share one `Thương hiệu` and show `Sản phẩm · Thương hiệu` per row.
- Unpaid drafts show no unsolicited Gate reminder banners and no explanatory receipt instructions. Accountant and Director pick one of the 4 inline account chips (`Sacombank | ACB | Vietcombank | Tiền mặt`), enter the amount, and submit `Lập phiếu thu` directly.
- A line's `delivered` quantity stays zero until the delivery slice exists, so `Đã giao đủ` still waits on delivery. Production settlement moves the money only.
- A short production run is not an overpayment case: the bill follows the produced quantity, so no refund is raised for it. `Cần hoàn khách` stays for a cancellation or an explicit over-collection.
